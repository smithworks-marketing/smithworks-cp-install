import fs from "node:fs";
import path from "node:path";
import { getSetting, setSetting } from "@/lib/data/ops/settings";
import { loadManifest } from "@/lib/data/manifest";
import { clearReleaseCache } from "@/lib/status-files";
import { parseRelease, type Release } from "@/lib/status";
import { developmentScreenOpen, heldReleases, updateWouldShow } from "@/lib/development-bench";

export const DEVELOPMENT_CORE_KEY = "development_core_disabled";
const RELEASE_ID = /^[a-z0-9._-]{1,64}$/;

export function parseDisabledCoreIds(raw: string | null) {
  if (!raw) return [] as string[];
  try {
    const value = JSON.parse(raw) as unknown;
    if (!Array.isArray(value)) return [];
    return value.filter((id): id is string => typeof id === "string" && RELEASE_ID.test(id));
  } catch {
    return [];
  }
}

export function corePreviewOn(input: { development: boolean; installed: string; held: Array<{ id: string; version: string }>; disabled: readonly string[] }) {
  if (!input.development) return false;
  const off = new Set(input.disabled);
  return input.held.some((item) => !off.has(item.id) && updateWouldShow(input.installed, item.version));
}

export function coreCanUnpublish(installed: string, version: string) {
  return updateWouldShow(installed, version);
}

export function publishedCoreReleases(releases: Release[], installed: string) {
  return releases.filter((release) => release.published && release.items.length > 0 && release.items.every((item) => item.kind === "core") && release.items.every((item) => coreCanUnpublish(installed, item.version)));
}

export async function disabledCoreIds() {
  return parseDisabledCoreIds(await getSetting(DEVELOPMENT_CORE_KEY));
}

export async function corePreviewActive() {
  try {
    if (!developmentScreenOpen()) return false;
    const installed = loadManifest().core;
    const held = heldReleases().flatMap((release) => release.items.filter((item) => item.kind === "core").map((item) => ({ id: release.id, version: item.version })));
    return corePreviewOn({ development: true, installed, held, disabled: await disabledCoreIds() });
  } catch {
    return false;
  }
}

export async function setCorePreviewDisabled(id: string, disabled: boolean) {
  if (!RELEASE_ID.test(id)) throw new Error("That release is not on this server.");
  const ids = new Set(await disabledCoreIds());
  if (disabled) ids.add(id);
  else ids.delete(id);
  await setSetting(DEVELOPMENT_CORE_KEY, JSON.stringify([...ids]));
}

export function unpublishCoreRelease(root: string, id: string) {
  if (!RELEASE_ID.test(id)) throw new Error("That release is not on this server.");
  const publishedDir = path.resolve(root, "releases", "published");
  const heldDir = path.resolve(root, "releases", "held");
  const published = path.join(publishedDir, `${id}.json`);
  const held = path.join(heldDir, `${id}.json`);
  if (!published.startsWith(publishedDir + path.sep) || !fs.existsSync(published)) throw new Error("That release is not on this server.");
  if (fs.existsSync(held)) throw new Error("That release is already in development.");
  const parsed = parseRelease(JSON.parse(fs.readFileSync(published, "utf8")), true);
  if (!parsed || !parsed.items.length || parsed.items.some((item) => item.kind !== "core")) throw new Error("That release is not on this server.");
  const installed = loadManifest(path.join(root, "install", "manifest.json")).core;
  if (parsed.items.some((item) => !coreCanUnpublish(installed, item.version))) throw new Error("That core release is installed on this site.");
  fs.mkdirSync(heldDir, { recursive: true });
  fs.renameSync(published, held);
  clearReleaseCache();
}

export function installedCoreVersion(root = process.cwd()) {
  return loadManifest(path.join(root, "install", "manifest.json")).core;
}
