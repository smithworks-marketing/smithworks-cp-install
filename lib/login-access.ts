import { decideAccountRequest } from "@/lib/account-approval";
import { createId, nowIso } from "@/lib/data/ids";
import { findPersonByEmail, getSetting, OperationError, recordAudit } from "@/lib/data/operations";
import { query } from "@/lib/data/db";
import { loginContent, type LoginOptions } from "@/lib/login-module";

export type AccessRequest = { id: string; kind: string; email: string; name: string; note: string; created_at: string };

export async function loginPolicy(): Promise<LoginOptions> {
  let raw: unknown = {};
  try {
    const stored = await getSetting("login_module");
    raw = stored ? JSON.parse(stored) : {};
  } catch {
    raw = {};
  }
  const content = loginContent(raw);
  return { accountRequest: content.accountRequest, recovery: content.recovery };
}

export async function submitAccountRequest(input: { name: string; email: string; note?: string }) {
  if (!(await loginPolicy()).accountRequest) throw new OperationError("Account requests are turned off.");
  const email = cleanEmail(input.email);
  const name = input.name.trim().slice(0, 120);
  const note = String(input.note || "").trim().slice(0, 500);
  if (!name) throw new OperationError("Enter a name.");
  await assertRoom();
  if (await openRequest("account", email)) return;
  // The decision stays unused until approval can create the invitation.
  await decideAccountRequest({ email, name, note });
  const id = createId();
  await query(
    "INSERT INTO access_requests (id, kind, email, name, note, status, created_at) VALUES (?, 'account', ?, ?, ?, 'open', ?)",
    [id, email, name, note, nowIso()],
  );
  await recordAudit({ action: "account.request", targetType: "access_request", targetId: id, result: "ok" });
}

export async function submitRecovery(emailValue: string) {
  if (!(await loginPolicy()).recovery) throw new OperationError("Username and password help is turned off.");
  const email = cleanEmail(emailValue);
  const person = await findPersonByEmail(email);
  if (!person || person.status !== "active") return;
  await assertRoom();
  if (await openRequest("recovery", email)) return;
  const id = createId();
  await query(
    "INSERT INTO access_requests (id, kind, email, name, note, status, created_at) VALUES (?, 'recovery', ?, ?, '', 'open', ?)",
    [id, email, person.name, nowIso()],
  );
  await recordAudit({ action: "account.recovery", targetType: "access_request", targetId: id, result: "ok" });
}

export async function listOpenAccessRequests() {
  return query<AccessRequest[]>(
    "SELECT id, kind, email, name, note, created_at FROM access_requests WHERE status = 'open' ORDER BY created_at",
  );
}

export async function closeAccessRequest(id: string, actorId?: string) {
  const rows = await query<Array<{ id: string }>>("SELECT id FROM access_requests WHERE id = ? AND status = 'open'", [id]);
  if (!rows[0]) return;
  await query("UPDATE access_requests SET status = 'closed' WHERE id = ?", [id]);
  await recordAudit({ actorId, action: "account.request.close", targetType: "access_request", targetId: id, result: "ok" });
}

function cleanEmail(value: string) {
  const email = value.trim().toLowerCase();
  if (!email.includes("@") || email.length > 255) throw new OperationError("Enter an email address.");
  return email;
}

async function openRequest(kind: string, email: string) {
  const rows = await query<Array<{ id: string }>>(
    "SELECT id FROM access_requests WHERE kind = ? AND email = ? AND status = 'open' LIMIT 1",
    [kind, email],
  );
  return rows[0] || null;
}

async function assertRoom() {
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const recent = await query<Array<{ n: number }>>("SELECT COUNT(*) AS n FROM access_requests WHERE created_at >= ?", [since]);
  if (Number(recent[0]?.n || 0) >= 30) throw new OperationError("Try again later.");
}
