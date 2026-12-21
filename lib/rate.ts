const hits = new Map<string, number[]>();

export function allowRate(key: string, limit = 60, now = Date.now()) {
  const recent = (hits.get(key) || []).filter((time) => now - time < 60_000);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}
