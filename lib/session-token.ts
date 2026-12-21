import { createHmac, timingSafeEqual } from "node:crypto";
import { loadSessionSecret } from "./data/env";

export const staffAbsoluteMs = 8 * 60 * 60 * 1000;
export const staffIdleMs = staffAbsoluteMs;
export const customerIdleMs = 30 * 60 * 1000;
export const customerAbsoluteMs = 12 * 60 * 60 * 1000;

export function signPayload(payload: string, key: string) {
  return createHmac("sha256", key).update(payload).digest("base64url");
}

function signingKey() {
  loadSessionSecret();
  return process.env.SESSION_SECRET || process.env.AUTH0_SECRET || "";
}

export function sessionSigningKey() {
  const key = signingKey();
  if (!key) throw new Error("SESSION_SECRET is not set");
  return key;
}

const ACTOR = /^[a-z0-9-]{8,40}$/i;

export function signSession(input: { personId: string; epoch: number; staff: boolean; actorId?: string; issued?: number; seen?: number }, now = Date.now()) {
  const issued = input.issued ?? now;
  const seen = input.seen ?? now;
  const role = input.staff ? "s" : "c";
  const actorId = input.actorId && ACTOR.test(input.actorId) ? input.actorId : "";
  const payload = actorId
    ? `${input.personId}.${input.epoch}.${role}.${issued}.${seen}.${actorId}`
    : `${input.personId}.${input.epoch}.${role}.${issued}.${seen}`;
  return `${payload}.${signPayload(payload, sessionSigningKey())}`;
}

function sessionParts(value: string) {
  const parts = value.split(".");
  if (parts.length !== 6 && parts.length !== 7) return null;
  const signature = parts[parts.length - 1];
  const actorId = parts.length === 7 ? parts[5] : "";
  if (actorId && !ACTOR.test(actorId)) return null;
  const [personId, epochText, role, issuedText, seenText] = parts;
  const payload = parts.slice(0, -1).join(".");
  return { personId, epochText, role, issuedText, seenText, actorId, signature, payload };
}

function accepted(value: string | undefined, now: number) {
  if (!value || !signingKey()) return null;
  const parsed = sessionParts(value);
  if (!parsed) return null;
  const expected = signPayload(parsed.payload, sessionSigningKey());
  const actualBuffer = Buffer.from(parsed.signature);
  const expectedBuffer = Buffer.from(expected);
  if (actualBuffer.length !== expectedBuffer.length || !timingSafeEqual(actualBuffer, expectedBuffer)) return null;
  const issued = Number(parsed.issuedText);
  const seen = Number(parsed.seenText);
  const idle = parsed.role === "s" ? staffIdleMs : customerIdleMs;
  const absolute = parsed.role === "s" ? staffAbsoluteMs : customerAbsoluteMs;
  if (now - issued > absolute || now - seen > idle) return { expired: true as const };
  return { expired: false as const, ...parsed, issued, seen };
}

export function refreshSessionToken(value: string | undefined, now = Date.now()) {
  const session = accepted(value, now);
  if (!session) return null;
  if (session.expired) return "";
  if (now - session.seen < 60 * 1000) return null;
  return signSession({
    personId: session.personId,
    epoch: Number(session.epochText),
    staff: session.role === "s",
    actorId: session.actorId,
    issued: session.issued,
    seen: now,
  }, now);
}

export function readSession(value: string | undefined, now = Date.now()) {
  const session = accepted(value, now);
  if (!session || session.expired) return null;
  return {
    personId: session.personId,
    epoch: Number(session.epochText),
    staff: session.role === "s",
    actorId: session.actorId,
    issued: session.issued,
    seen: session.seen,
  };
}
