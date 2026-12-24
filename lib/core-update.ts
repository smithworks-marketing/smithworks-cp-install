import { compareVersions } from "@/lib/status";

export { coreBuildSentences, coreForgeIntervalMs, coreForgeLine, coreForgeLines, coreWatchAction } from "@/lib/core-build-lines";

const VERSION = /^\d+\.\d+\.\d+$/;

function readManifest(text: string) {
  let manifest: { core?: unknown };
  try {
    manifest = JSON.parse(text) as { core?: unknown };
  } catch {
    throw new Error("The installed core version could not be read.");
  }
  if (typeof manifest.core !== "string" || !VERSION.test(manifest.core)) throw new Error("The installed core version could not be read.");
  return manifest;
}

export function previousPublishedCore(installed: string, published: string[]) {
  if (!VERSION.test(installed)) return "";
  const older = published.filter((version) => VERSION.test(version) && compareVersions(version, installed) < 0);
  older.sort((left, right) => compareVersions(right, left));
  return older[0] || "";
}

export function manifestForCoreUpdate(text: string, version: string) {
  if (!VERSION.test(version)) throw new Error("That core version is not available.");
  const manifest = readManifest(text);
  if (compareVersions(version, String(manifest.core)) <= 0) throw new Error("That core version is already installed.");
  manifest.core = version;
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

export function manifestForCoreRollback(text: string, version: string, published: string[]) {
  if (!publishedCoreListed(version, published)) throw new Error("That core version is not published.");
  const manifest = readManifest(text);
  if (previousPublishedCore(String(manifest.core), published) !== version) throw new Error("That core version is not the previous one.");
  manifest.core = version;
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

export function publishedCoreListed(version: string, published: string[]) {
  return VERSION.test(version) && published.includes(version);
}

export function coreBuildInstallsOffered(runningVersion: string | undefined, offeredVersion: string | undefined) {
  return Boolean(runningVersion && offeredVersion && runningVersion === offeredVersion);
}
