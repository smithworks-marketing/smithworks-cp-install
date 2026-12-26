import { timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { savedDatabaseFile } from "@/lib/data/env";

export function setupBackupTokenFile() {
  return path.join(path.dirname(savedDatabaseFile()), "setup-backup-token");
}

function sameToken(given: string, expected: string) {
  const left = Buffer.from(given);
  const right = Buffer.from(expected);
  if (!given || left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function setupBackupTokenMatches(given: string, now = Date.now()) {
  const envToken = (process.env.SETUP_BACKUP_TOKEN || "").trim();
  if (envToken && sameToken(given, envToken)) return true;
  const file = setupBackupTokenFile();
  if (!fs.existsSync(file)) return false;
  const [token = "", expires = ""] = fs.readFileSync(file, "utf8").split("\n").map((line) => line.trim());
  if (!token || !expires) return false;
  const until = Date.parse(expires);
  if (!Number.isFinite(until) || until < now) return false;
  return sameToken(given, token);
}
