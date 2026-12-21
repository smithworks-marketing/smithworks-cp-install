import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { savedDatabaseFile } from "@/lib/data/env";

export const SETUP_PROOF_COOKIE = "sw-setup-proof";

function proofFile() {
  return path.join(path.dirname(savedDatabaseFile()), "setup-proof");
}

export function issueSetupProof() {
  const token = randomBytes(32).toString("hex");
  const file = proofFile();
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  fs.writeFileSync(file, createHash("sha256").update(token).digest("hex"), { mode: 0o600 });
  return token;
}

export function setupProofMatches(token: string | undefined) {
  if (!token) return false;
  const file = proofFile();
  if (!fs.existsSync(file)) return false;
  const saved = Buffer.from(fs.readFileSync(file, "utf8").trim());
  const given = Buffer.from(createHash("sha256").update(token).digest("hex"));
  if (saved.length !== given.length) return false;
  return timingSafeEqual(saved, given);
}

export function clearSetupProof() {
  fs.rmSync(proofFile(), { force: true });
}
