import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ensureCustomDirectories } from "@/lib/custom-directories";
import { OperationError } from "@/lib/data/operations";
import { clearCopiedSignIns } from "@/lib/setup";
import { applyPendingRestore, stageBackupUpload } from "@/lib/setup-restore";

export const INSTALL_SEED_CATALOG = "https://raw.githubusercontent.com/smithworks-marketing/smithworks-cp-install/main/seed.json";

const OWN_HOSTS = new Set(["cp.smithworks.marketing", "cp-starter.smithworks.marketing"]);

export type StarterBackup = {
  createdAt: string;
  status: string;
  database: boolean;
  host?: string;
};

export function siteHost(base = process.env.APP_BASE_URL || "") {
  try {
    return new URL(base).host;
  } catch {
    return "";
  }
}

export function siteIsStarterOrigin(base = process.env.APP_BASE_URL || "") {
  return OWN_HOSTS.has(siteHost(base));
}

export function newestStarterBackup<T extends StarterBackup>(records: T[], host: string) {
  const saved = records.filter((record) => record.status === "saved" && record.database);
  const mine = saved.filter((record) => record.host === host);
  const pool = mine.length ? mine : saved.filter((record) => !record.host);
  return pool.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] || null;
}

export function httpsAddress(value: string) {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new OperationError("The starting site could not be copied.");
  }
  if (parsed.protocol !== "https:") throw new OperationError("The starting site could not be copied.");
  return parsed.toString();
}

export function seedZipAddress(catalogText: string, override = "") {
  const chosen = override.trim();
  if (chosen) return httpsAddress(chosen);
  let parsed: { url?: unknown };
  try {
    parsed = JSON.parse(catalogText) as { url?: unknown };
  } catch {
    throw new OperationError("The starting site could not be copied.");
  }
  if (typeof parsed.url !== "string" || !parsed.url) throw new OperationError("The starting site could not be copied.");
  return httpsAddress(parsed.url);
}

export async function installStarterSite() {
  const override = process.env.SETUP_SEED_URL?.trim() || "";
  let address = "";
  if (override) address = httpsAddress(override);
  else {
    const catalog = await fetch(INSTALL_SEED_CATALOG, { signal: AbortSignal.timeout(30000) });
    if (!catalog.ok) throw new OperationError("The starting site could not be copied.");
    address = seedZipAddress(await catalog.text());
  }
  const response = await fetch(address, { signal: AbortSignal.timeout(180000) });
  if (new URL(response.url).protocol !== "https:") throw new OperationError("The starting site could not be copied.");
  if (response.status === 404) throw new OperationError("The starting site has no saved backup.");
  if (!response.ok) throw new OperationError("The starting site could not be copied.");
  const destination = path.join(os.tmpdir(), `swcp-starter-${Date.now()}.zip`);
  fs.writeFileSync(destination, Buffer.from(await response.arrayBuffer()), { mode: 0o600 });
  try {
    const staged = await stageBackupUpload(fs.readFileSync(destination));
    await applyPendingRestore(staged.id, { code: false, replaceFiles: true });
    await clearCopiedSignIns();
    ensureCustomDirectories();
  } catch (error) {
    if (error instanceof OperationError) throw error;
    throw new OperationError("The starting site backup could not be read.");
  } finally {
    fs.rmSync(destination, { force: true });
  }
}
