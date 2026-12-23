import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { savedDatabaseFile, sessionSecretFiles } from "@/lib/data/env";

const PREFIX = "enc:v1:";

function databaseReady() {
  return Boolean(
    (process.env.DATABASE_USER && process.env.DATABASE_PASSWORD && process.env.DATABASE_NAME)
    || fs.existsSync(savedDatabaseFile())
    || process.env.DATABASE_CONFIG_FILE,
  );
}

export function settingsSecretFile() {
  for (const file of sessionSecretFiles()) {
    if (fs.existsSync(file)) return path.join(path.dirname(file), "settings-secret");
  }
  return path.join(path.dirname(savedDatabaseFile()), "settings-secret");
}

export function settingsSecretFiles() {
  const files = [settingsSecretFile()];
  for (const file of sessionSecretFiles()) {
    const beside = path.join(path.dirname(file), "settings-secret");
    if (!files.includes(beside)) files.push(beside);
  }
  const besideDatabase = path.join(path.dirname(savedDatabaseFile()), "settings-secret");
  if (!files.includes(besideDatabase)) files.push(besideDatabase);
  const home = process.env.HOME || "";
  const domainHome = home.match(/^(\/home\/[^/]+)\/domains\/[^/]+\/?$/);
  if (!process.env.DATABASE_CONFIG_FILE && domainHome) {
    const accountFile = path.join(domainHome[1], "settings-secret");
    if (!files.includes(accountFile)) files.push(accountFile);
  }
  return files;
}

function readSecret() {
  if (process.env.SETTINGS_SECRET) return process.env.SETTINGS_SECRET;
  for (const file of settingsSecretFiles()) {
    if (!fs.existsSync(file)) continue;
    const secret = fs.readFileSync(file, "utf8").trim();
    if (!secret) continue;
    process.env.SETTINGS_SECRET = secret;
    return secret;
  }
  return "";
}

export function ensureSettingsSecret() {
  const existing = readSecret();
  if (existing) return existing;
  if (!databaseReady()) return "";
  const secret = randomBytes(32).toString("hex");
  const file = settingsSecretFile();
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  fs.writeFileSync(file, `${secret}\n`, { mode: 0o600 });
  fs.chmodSync(file, 0o600);
  process.env.SETTINGS_SECRET = secret;
  return secret;
}

function keyBytes() {
  const secret = ensureSettingsSecret() || readSecret();
  if (!secret) throw new Error("The settings secret is not set.");
  return Buffer.from(secret.slice(0, 64).padEnd(64, "0"), "hex");
}

export function isProtectedSetting(value: string | null | undefined) {
  return Boolean(value && value.startsWith(PREFIX));
}

export function protectSetting(value: string) {
  if (!value) return "";
  if (isProtectedSetting(value)) return value;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyBytes(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function revealSetting(value: string | null | undefined) {
  const text = String(value || "");
  if (!text) return "";
  if (!isProtectedSetting(text)) return text;
  const parts = text.slice(PREFIX.length).split(":");
  if (parts.length !== 3) throw new Error("That stored secret could not be read.");
  const decipher = createDecipheriv("aes-256-gcm", keyBytes(), Buffer.from(parts[0], "base64"));
  decipher.setAuthTag(Buffer.from(parts[1], "base64"));
  return Buffer.concat([decipher.update(Buffer.from(parts[2], "base64")), decipher.final()]).toString("utf8");
}
