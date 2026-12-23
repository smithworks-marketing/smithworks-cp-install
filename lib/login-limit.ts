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
