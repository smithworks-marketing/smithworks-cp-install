import { query } from "@/lib/data/db";
import { createId, nowIso } from "@/lib/data/ids";
import { OperationError } from "@/lib/data/operations";
import { noteEmailUnsubscribed } from "@/lib/data/email-sends";
import { SYSTEM_EMAILS } from "@/lib/system-emails";

export type EmailSubscription = {
  id: string;
  name: string;
  required: boolean;
  systemKey: string;
};

function rowOf(row: { id: string; name: string; required: number; system_key: string }): EmailSubscription {
  return { id: row.id, name: row.name, required: Number(row.required) === 1, systemKey: row.system_key || "" };
}

export function subscriptionLabel(item: { name: string; required: boolean }) {
  return item.required ? `${item.name} (required)` : item.name;
}

export async function listSubscriptions() {
  const rows = await query<Array<{ id: string; name: string; required: number; system_key: string }>>(
    "SELECT id, name, required, system_key FROM email_subscriptions ORDER BY required DESC, name",
  );
  return rows.map(rowOf);
}

export async function ensureEmailSubscriptions() {
  for (const systemEmail of SYSTEM_EMAILS) {
    const existing = await query<Array<{ id: string }>>("SELECT id FROM email_subscriptions WHERE system_key = ? LIMIT 1", [systemEmail.key]);
    let id = existing[0]?.id || "";
    const now = nowIso();
    if (!id) {
      id = createId();
      await query(
        "INSERT INTO email_subscriptions (id, name, required, system_key, created_at, updated_at) VALUES (?, ?, 1, ?, ?, ?)",
        [id, systemEmail.title, systemEmail.key, now, now],
      );
    }
    await query("UPDATE emails SET subscription_id = ? WHERE system_key = ? AND (subscription_id = '' OR subscription_id IS NULL)", [id, systemEmail.key]);
  }
}

export function subscriptionOn(required: boolean, optedOut: boolean) {
  return required || !optedOut;
}

export async function optedOutIds(email: string) {
  const address = email.trim().toLowerCase();
  if (!address) return new Set<string>();
  const rows = await query<Array<{ subscription_id: string }>>("SELECT subscription_id FROM email_subscription_off WHERE email = ?", [address]);
  return new Set(rows.map((row) => row.subscription_id));
}

export async function subscriptionBlocks(emailId: string, to: string) {
  if (!emailId) return false;
  const rows = await query<Array<{ subscription_id: string; required: number | null }>>(
    `SELECT e.subscription_id, s.required
     FROM emails e LEFT JOIN email_subscriptions s ON s.id = e.subscription_id
     WHERE e.id = ? LIMIT 1`,
    [emailId],
  );
  const subscriptionId = rows[0]?.subscription_id || "";
  if (!subscriptionId || Number(rows[0]?.required) === 1) return false;
  const off = await query<Array<{ email: string }>>(
    "SELECT email FROM email_subscription_off WHERE email = ? AND subscription_id = ? LIMIT 1",
    [to.trim().toLowerCase(), subscriptionId],
  );
  return Boolean(off[0]);
}

export async function saveSubscriptionChoices(email: string, selected: Set<string>) {
  const address = email.trim().toLowerCase();
  if (!address.includes("@")) throw new OperationError("Enter an email.");
  const subscriptions = await listSubscriptions();
  for (const item of subscriptions) {
    if (item.required || selected.has(item.id)) {
      await query("DELETE FROM email_subscription_off WHERE email = ? AND subscription_id = ?", [address, item.id]);
      continue;
    }
    const existing = await query<Array<{ email: string }>>("SELECT email FROM email_subscription_off WHERE email = ? AND subscription_id = ? LIMIT 1", [address, item.id]);
    if (!existing[0]) await query("INSERT INTO email_subscription_off (email, subscription_id, updated_at) VALUES (?, ?, ?)", [address, item.id, nowIso()]);
    await noteEmailUnsubscribed({ email: address, subscriptionId: item.id });
  }
}

export async function createSubscription(name: string) {
  const title = name.replace(/\s+/g, " ").trim();
  if (!title) throw new OperationError("Enter a name.");
  if (title.length > 80) throw new OperationError("That name is too long.");
  const id = createId();
  const now = nowIso();
  await query(
    "INSERT INTO email_subscriptions (id, name, required, system_key, created_at, updated_at) VALUES (?, ?, 0, '', ?, ?)",
    [id, title, now, now],
  );
  return id;
}

export async function renameSubscription(id: string, name: string) {
  const title = name.replace(/\s+/g, " ").trim();
  if (!title) throw new OperationError("Enter a name.");
  const rows = await query<Array<{ id: string }>>("SELECT id FROM email_subscriptions WHERE id = ? LIMIT 1", [id]);
  if (!rows[0]) throw new OperationError("That subscription was not found.");
  await query("UPDATE email_subscriptions SET name = ?, updated_at = ? WHERE id = ?", [title.slice(0, 80), nowIso(), id]);
}

export async function deleteSubscription(id: string) {
  const rows = await query<Array<{ required: number }>>("SELECT required FROM email_subscriptions WHERE id = ? LIMIT 1", [id]);
  if (!rows[0]) return;
  if (Number(rows[0].required) === 1) throw new OperationError("This email can't be turned off.");
  await query("UPDATE emails SET subscription_id = '' WHERE subscription_id = ?", [id]);
  await query("DELETE FROM email_subscription_off WHERE subscription_id = ?", [id]);
  await query("DELETE FROM email_subscriptions WHERE id = ?", [id]);
}

export async function assignSubscriptionEmails(id: string, emailIds: string[]) {
  const rows = await query<Array<{ required: number }>>("SELECT required FROM email_subscriptions WHERE id = ? LIMIT 1", [id]);
  if (!rows[0]) throw new OperationError("That subscription was not found.");
  if (Number(rows[0].required) === 1) return;
  const wanted = new Set(emailIds.filter(Boolean));
  const custom = await query<Array<{ id: string; subscription_id: string; system_key: string }>>("SELECT id, subscription_id, system_key FROM emails");
  for (const email of custom) {
    if (email.system_key) continue;
    if (wanted.has(email.id)) {
      await query("UPDATE emails SET subscription_id = ? WHERE id = ?", [id, email.id]);
      continue;
    }
    if (email.subscription_id === id) await query("UPDATE emails SET subscription_id = '' WHERE id = ?", [email.id]);
  }
}
