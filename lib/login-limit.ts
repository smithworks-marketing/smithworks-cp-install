import { createId } from "@/lib/data/ids";
import { query } from "@/lib/data/db";

const WINDOW_MS = 15 * 60 * 1000;
const EMAIL_LIMIT = 8;
const ADDRESS_LIMIT = 20;
const hits = new Map<string, number[]>();

function recent(key: string, now: number) {
  return (hits.get(key) || []).filter((time) => now - time < WINDOW_MS);
}

function under(key: string, limit: number, now: number) {
  return recent(key, now).length < limit;
}

function emailKey(email: string) {
  return `email:${email.trim().toLowerCase()}`;
}

function addressKey(address: string) {
  return `address:${address.trim() || "local"}`;
}

export function allowLoginAttempt(email: string, address: string, now = Date.now()) {
  return under(emailKey(email), EMAIL_LIMIT, now) && under(addressKey(address), ADDRESS_LIMIT, now);
}

export function recordLoginFailure(email: string, address: string, now = Date.now()) {
  for (const key of [emailKey(email), addressKey(address)]) {
    const next = recent(key, now);
    next.push(now);
    hits.set(key, next);
  }
}

export function clearLoginFailures(email: string) {
  hits.delete(emailKey(email));
}

export function resetLoginLimit() {
  hits.clear();
}

async function storedCount(key: string, now: number) {
  const since = new Date(now - WINDOW_MS).toISOString();
  const rows = await query<Array<{ n: number }>>(
    "SELECT COUNT(*) AS n FROM login_failures WHERE fail_key = ? AND failed_at >= ?",
    [key, since],
  );
  return Number(rows[0]?.n || 0);
}

export async function allowStoredLoginAttempt(email: string, address: string, now = Date.now()) {
  try {
    return (await storedCount(emailKey(email), now)) < EMAIL_LIMIT && (await storedCount(addressKey(address), now)) < ADDRESS_LIMIT;
  } catch {
    return allowLoginAttempt(email, address, now);
  }
}

export async function recordStoredLoginFailure(email: string, address: string, now = Date.now()) {
  recordLoginFailure(email, address, now);
  const stamp = new Date(now).toISOString();
  try {
    for (const key of [emailKey(email), addressKey(address)]) {
      await query("INSERT INTO login_failures (id, fail_key, failed_at) VALUES (?, ?, ?)", [createId(), key, stamp]);
    }
  } catch {
    // The memory count still stops a burst when the table cannot be written.
  }
}

export async function clearStoredLoginFailures(email: string) {
  clearLoginFailures(email);
  try {
    await query("DELETE FROM login_failures WHERE fail_key = ?", [emailKey(email)]);
  } catch {
    // The memory count is already clear.
  }
}
