import { createId } from "@/lib/data/ids";
import { query } from "@/lib/data/db";
import { allowRate } from "@/lib/rate";

const HOUR = 60 * 60 * 1000;

export async function allowStoredRequest(key: string, limit: number, now = Date.now()) {
  const stamp = new Date(now).toISOString();
  const since = new Date(now - HOUR).toISOString();
  try {
    const rows = await query<Array<{ n: number }>>(
      "SELECT COUNT(*) AS n FROM request_limits WHERE limit_key = ? AND hit_at >= ?",
      [key, since],
    );
    if (Number(rows[0]?.n || 0) >= limit) return false;
    await query("INSERT INTO request_limits (id, limit_key, hit_at) VALUES (?, ?, ?)", [createId(), key, stamp]);
    return true;
  } catch {
    return allowRate(key, limit, now);
  }
}
