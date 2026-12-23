import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const MAP: Record<string, string> = {
  HOST: "DATABASE_HOST",
  PORT: "DATABASE_PORT",
  DATABASE: "DATABASE_NAME",
  USER: "DATABASE_USER",
  PASSWORD: "DATABASE_PASSWORD",
};

export function savedDatabaseFile() {
  if (process.env.DATABASE_CONFIG_FILE) return path.resolve(process.env.DATABASE_CONFIG_FILE);
  const home = process.env.HOME || "";
  if (process.env.NODE_ENV === "production" && home.startsWith("/home/")) return path.join(home, "smithworks-cp-database.env");
  return path.join(process.cwd(), "var", "database.env");
}

function configured() {
  return Boolean(process.env.DATABASE_USER && process.env.DATABASE_PASSWORD && process.env.DATABASE_NAME);
}

function loadFile(file: string | undefined) {
  if (!file || !fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const index = line.indexOf("=");
    const key = line.slice(0, index).trim();
    const dest = MAP[key];
    if (dest && !process.env[dest]) process.env[dest] = line.slice(index + 1).trim();
  }
}

export function sessionSecretFile() {
  return path.join(path.dirname(savedDatabaseFile()), "session-secret");
}

export function sessionSecretFiles() {
  const files = [sessionSecretFile()];
  const home = process.env.HOME || "";
  const domainHome = home.match(/^(\/home\/[^/]+)\/domains\/[^/]+\/?$/);
  if (!process.env.DATABASE_CONFIG_FILE && domainHome) {
    const accountFile = path.join(domainHome[1], "session-secret");
    if (!files.includes(accountFile)) files.push(accountFile);
  }
  return files;
}

export function loadSessionSecret() {
  if (process.env.SESSION_SECRET) return;
  for (const file of sessionSecretFiles()) {
    if (!fs.existsSync(file)) continue;
    const secret = fs.readFileSync(file, "utf8").trim();
    if (!secret) continue;
    process.env.SESSION_SECRET = secret;
    return;
  }
}

export function ensureSessionSecret() {
  if (process.env.SESSION_SECRET) return;
  loadSessionSecret();
  if (process.env.SESSION_SECRET || !fs.existsSync(savedDatabaseFile())) return;
  const secret = randomBytes(32).toString("hex");
  const file = sessionSecretFile();
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  fs.writeFileSync(file, `${secret}\n`, { mode: 0o600 });
  fs.chmodSync(file, 0o600);
  process.env.SESSION_SECRET = secret;
}

export function clearSessionSecret() {
  const file = sessionSecretFile();
  const saved = fs.existsSync(file) ? fs.readFileSync(file, "utf8").trim() : "";
  fs.rmSync(file, { force: true });
  if (saved && process.env.SESSION_SECRET === saved) delete process.env.SESSION_SECRET;
}

export function loadDatabaseEnv() {
  if (!configured()) loadFile(process.env.DATABASE_ENV_FILE);
  if (!configured()) loadFile(savedDatabaseFile());
  ensureSessionSecret();
}
