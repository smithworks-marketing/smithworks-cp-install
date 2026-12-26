import fs from "node:fs";
import path from "node:path";
import { coreUpdaterScript } from "@/lib/core-backup";

const DOMAIN = /^[a-z0-9.-]{1,253}$/;
const USERNAME = /^[a-z0-9]{1,32}$/;
const VERSION = /^\d+\.\d+\.\d+$/;

export type HostLogin = { token: string; username: string; domain: string };
export type WaitingCoreAction = { version: string; rollback: boolean };

export function coreUpdaterHome(cwd = process.cwd()) {
  const script = coreUpdaterScript(cwd);
  if (script) return path.dirname(script);
  const fallback = path.resolve(cwd, "..", "..", "..", "..", "core-updater");
  return fallback;
}

export function hostLoginFile(cwd = process.cwd()) {
  return path.join(coreUpdaterHome(cwd), "host-login.json");
}

export function waitingFile(cwd = process.cwd()) {
  return path.join(coreUpdaterHome(cwd), "waiting.json");
}

export function selfUpdateScript(cwd = process.cwd()) {
  const file = path.join(cwd, "scripts", "core-self-update.mjs");
  if (fs.existsSync(file)) return file;
  const beside = path.join(coreUpdaterHome(cwd), "core-self-update.mjs");
  return fs.existsSync(beside) ? beside : "";
}

export function selfRestoreScript(cwd = process.cwd()) {
  const beside = path.join(coreUpdaterHome(cwd), "core-restore.mjs");
  if (fs.existsSync(beside)) return beside;
  const file = path.join(cwd, "scripts", "core-restore.mjs");
  return fs.existsSync(file) ? file : "";
}

export function readHostLogin(cwd = process.cwd()): HostLogin | null {
  try {
    const parsed = JSON.parse(fs.readFileSync(hostLoginFile(cwd), "utf8")) as { token?: unknown; username?: unknown; domain?: unknown };
    if (typeof parsed.token !== "string" || parsed.token.length < 16) return null;
    if (typeof parsed.username !== "string" || !USERNAME.test(parsed.username)) return null;
    if (typeof parsed.domain !== "string" || !DOMAIN.test(parsed.domain)) return null;
    return { token: parsed.token, username: parsed.username, domain: parsed.domain };
  } catch {
    return null;
  }
}

export function hostLoginReady(cwd = process.cwd()) {
  return Boolean(readHostLogin(cwd) && selfUpdateScript(cwd));
}

export function clearHostLogin(cwd = process.cwd()) {
  try {
    fs.unlinkSync(hostLoginFile(cwd));
  } catch {
    // The host login is already gone.
  }
}

export function writeHostLogin(input: { token: string; username: string; domain: string }, cwd = process.cwd()) {
  const token = input.token.trim();
  const username = input.username.trim();
  const domain = input.domain.trim().toLowerCase();
  if (token.length < 16) throw new Error("The host login was not saved. Enter the Hostinger API token.");
  if (!USERNAME.test(username)) throw new Error("The host login was not saved. Enter the Hostinger username.");
  if (!DOMAIN.test(domain)) throw new Error("The host login was not saved. This site's domain could not be read.");
  const home = coreUpdaterHome(cwd);
  fs.mkdirSync(home, { recursive: true, mode: 0o700 });
  const file = hostLoginFile(cwd);
  fs.writeFileSync(file, JSON.stringify({ token, username, domain }));
  fs.chmodSync(file, 0o600);
}

export function readWaiting(cwd = process.cwd()): WaitingCoreAction | null {
  try {
    const parsed = JSON.parse(fs.readFileSync(waitingFile(cwd), "utf8")) as { version?: unknown; rollback?: unknown };
    if (typeof parsed.version !== "string" || !VERSION.test(parsed.version)) return null;
    return { version: parsed.version, rollback: parsed.rollback === true };
  } catch {
    return null;
  }
}

export function writeWaiting(action: WaitingCoreAction, cwd = process.cwd()) {
  if (!VERSION.test(action.version)) throw new Error("That core version is not available.");
  const home = coreUpdaterHome(cwd);
  fs.mkdirSync(home, { recursive: true, mode: 0o700 });
  fs.writeFileSync(waitingFile(cwd), JSON.stringify({ version: action.version, rollback: action.rollback === true }));
}

export function clearWaiting(cwd = process.cwd()) {
  try {
    fs.unlinkSync(waitingFile(cwd));
  } catch {
    // The waiting action is already gone.
  }
}

export function siteDomain(cwd = process.cwd()) {
  const login = readHostLogin(cwd);
  if (login) return login.domain;
  try {
    const config = JSON.parse(fs.readFileSync(path.join(coreUpdaterHome(cwd), "config.json"), "utf8")) as { domain?: unknown };
    if (typeof config.domain === "string" && DOMAIN.test(config.domain)) return config.domain;
  } catch {
    // The coordinator config is optional once a host login is saved.
  }
  try {
    return new URL(process.env.APP_BASE_URL || "").host;
  } catch {
    return "";
  }
}
