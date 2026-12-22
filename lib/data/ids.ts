import { randomUUID, createHash, randomBytes } from "node:crypto";

export function createId() {
  return randomUUID();
}

export function nowIso() {
  return new Date().toISOString();
}

export function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function createToken() {
  return randomBytes(24).toString("hex");
}
