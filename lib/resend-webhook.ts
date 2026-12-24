import { createHmac, timingSafeEqual } from "node:crypto";

export function resendWebhookValid(body: string, headers: { id: string; timestamp: string; signature: string }, secret: string, now = Date.now()) {
  const stamp = Number(headers.timestamp);
  if (!headers.id || !Number.isFinite(stamp) || Math.abs(now - stamp * 1000) > 5 * 60 * 1000) return false;
  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  if (!key.length) return false;
  const expected = createHmac("sha256", key).update(`${headers.id}.${headers.timestamp}.${body}`).digest("base64");
  const candidates = headers.signature.split(" ").flatMap((part) => {
    const [, value] = part.split(",");
    return value ? [value] : [];
  });
  return candidates.some((value) => {
    const left = Buffer.from(value);
    const right = Buffer.from(expected);
    return left.length === right.length && timingSafeEqual(left, right);
  });
}
