import fs from "node:fs";
import path from "node:path";
import { EXTENSIONS } from "@/lib/extensions";
import { loadManifest } from "@/lib/data/manifest";
import { themeInfo } from "@/lib/theme-fields";
import { compareVersions, parseRelease, writableReleaseFile, type InstalledItem, type Release, type ReleaseChannel } from "@/lib/status";

export type PublishedPointer = {
  version: string;
  tag: string;
  commit: string;
  testing: boolean;
  ahead: boolean;
  developmentHosts: string[];
};

const REPO = "smithworks-marketing/smithworks-cp";
const CANONICAL = "https://cp.smithworks.marketing/api/releases";
const CLIENT_CATALOG_LIMIT = 200000;

export function readPublishedPointer(root = process.cwd()): PublishedPointer {
  const file = path.join(root, "install", "published.json");
  const fallback: PublishedPointer = {
    version: "0.1.0",
    tag: "v0.1.0",
    commit: "29008f416be5d9f62f89c74c41a26d26112b2fa9",
    testing: true,
    ahead: false,
    developmentHosts: ["cp.smithworks.marketing"],
  };
  if (!fs.existsSync(file)) return fallback;
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<PublishedPointer>;
    return {
      version: typeof parsed.version === "string" ? parsed.version : fallback.version,
      tag: typeof parsed.tag === "string" ? parsed.tag : fallback.tag,
      commit: typeof parsed.commit === "string" ? parsed.commit : fallback.commit,
      testing: parsed.testing !== false,
      ahead: parsed.ahead === true,
      developmentHosts: Array.isArray(parsed.developmentHosts) && parsed.developmentHosts.every((host) => typeof host === "string") ? parsed.developmentHosts : fallback.developmentHosts,
    };
  } catch {
    return fallback;
  }
}

export function readAhead(root = process.cwd()) {
  const file = path.join(root, "install", "build.json");
  if (fs.existsSync(file)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as { ahead?: unknown };
      if (parsed.ahead === true) return true;
    } catch {
      return readPublishedPointer(root).ahead;
    }
  }
  return readPublishedPointer(root).ahead;
}

function readReleaseDir(directory: string, published: boolean) {
  if (!fs.existsSync(directory)) return [] as Release[];
  return fs.readdirSync(directory).filter((file) => file.endsWith(".json")).flatMap((file) => {
    try {
      const parsed = parseRelease(JSON.parse(fs.readFileSync(path.join(directory, file), "utf8")), published);
      return parsed ? [parsed] : [];
    } catch {
      return [];
    }
  });
}

export function missingCatalogReleases(root: string, ids: string[]) {
  return ids.filter((id) => !/^[a-z0-9._-]{1,64}$/.test(id) || !fs.existsSync(path.join(root, "releases", "published", `${id}.json`)));
}

export function readLocalReleases(root = process.cwd()) {
  return [
    ...readReleaseDir(path.join(root, "releases", "published"), true),
    ...readReleaseDir(path.join(root, "releases", "held"), false),
  ];
}

function withoutTexts(release: Release): Release {
  return { ...release, texts: {} };
}

function withoutDigests(release: Release): Release {
  return { ...release, digests: {} };
}

function newestItemVersions(releases: Release[], builds: boolean) {
  const newest = new Map<string, string>();
  for (const release of releases) {
    if (release.build !== builds) continue;
    for (const item of release.items) {
      const key = `${item.kind}:${item.id}`;
      const current = newest.get(key);
      if (!current || compareVersions(item.version, current) > 0) newest.set(key, item.version);
    }
  }
  return newest;
}

function isCurrentItem(release: Release, newest: Map<string, string>) {
  return release.items.some((item) => newest.get(`${item.kind}:${item.id}`) === item.version);
}

export function publishedCatalogBody(pointer: { version: string; tag: string; commit: string }, releases: Release[]) {
  const newestCopy = newestItemVersions(releases, false);
  const newestCore = newestItemVersions(releases, true);
  let slim = releases.map((release) => {
    if (release.build) return withoutTexts(release);
    return isCurrentItem(release, newestCopy) ? release : withoutTexts(release);
  });
  const bodyFor = (list: Release[]) => JSON.stringify({
    publishedVersion: pointer.version,
    tag: pointer.tag,
    commit: pointer.commit,
    releases: list,
  });
  let body = bodyFor(slim);
  if (body.length <= CLIENT_CATALOG_LIMIT) return body;
  slim = slim.map((release) => {
    if (!release.build || !release.items.some((item) => item.kind === "core")) return release;
    return isCurrentItem(release, newestCore) ? release : withoutDigests(release);
  });
  body = bodyFor(slim);
  if (body.length <= CLIENT_CATALOG_LIMIT) return body;
  const ranked = slim.map((release, index) => ({ index, size: JSON.stringify(release.texts).length })).filter((item) => item.size > 2).sort((left, right) => right.size - left.size);
  for (const item of ranked) {
    slim = slim.map((release, index) => index === item.index ? withoutTexts(release) : release);
    body = bodyFor(slim);
    if (body.length <= CLIENT_CATALOG_LIMIT) return body;
  }
  return body;
}

export function extensionFileVersion(root: string, id: string) {
  if (!/^[a-z0-9-]+$/.test(id)) return "";
  const file = path.join(root, "core", "extensions", id, "extension.json");
  if (!file.startsWith(path.resolve(root) + path.sep) || !fs.existsSync(file)) return "";
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as { version?: unknown };
    return typeof parsed.version === "string" ? parsed.version : "";
  } catch {
    return "";
  }
}

export function installedCatalog(enabled: ReadonlySet<string>, root = process.cwd(), installed: ReadonlySet<string> = enabled): InstalledItem[] {
  const manifest = loadManifest(path.join(root, "install", "manifest.json"));
  const items: InstalledItem[] = [{ id: "core", kind: "core", name: "Core", version: manifest.core }];
  const theme = themeInfo(manifest.theme.id);
  items.push({ id: manifest.theme.id, kind: "theme", name: theme?.name || manifest.theme.id, version: theme?.version || manifest.theme.version });
  const recordedModules = new Map((manifest.modules || []).map((item) => [item.id, item.version]));
  const modules = path.join(root, "core", "modules");
  if (fs.existsSync(modules)) {
    for (const entry of fs.readdirSync(modules, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const file = path.join(modules, entry.name, "module.json");
      if (!fs.existsSync(file)) continue;
      const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as { id?: string; name?: string; version?: string };
      if (!parsed.id || !parsed.name) continue;
      if (EXTENSIONS.some((extension) => extension.id === parsed.id) && !enabled.has(parsed.id) && !installed.has(parsed.id)) continue;
      items.push({ id: parsed.id, kind: "module", name: parsed.name, version: recordedModules.get(parsed.id) || parsed.version || manifest.core });
    }
  }
  const versions = new Map<string, string>();
  for (const extension of manifest.extensions) versions.set(extension.id, extension.version);
  for (const client of manifest.clientPackages) versions.set(client.id, client.version);
  for (const extension of EXTENSIONS) {
    if (!installed.has(extension.id) && !enabled.has(extension.id)) continue;
    items.push({ id: extension.id, kind: "extension", name: extension.name, version: versions.get(extension.id) || extensionFileVersion(root, extension.id) || manifest.core });
  }
  const rank = { core: 0, theme: 1, module: 2, extension: 3 };
  return items.sort((left, right) => rank[left.kind] - rank[right.kind] || left.name.localeCompare(right.name));
}

function mergeReleases(local: Release[], remote: Release[]) {
  const byId = new Map(local.map((release) => [release.id, release]));
  for (const release of remote) byId.set(release.id, release);
  return [...byId.values()];
}

async function readJson(url: string, token = "") {
  const headers: Record<string, string> = { Accept: "application/json", "User-Agent": "smithworks-cp" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(String(response.status));
  const text = await response.text();
  if (text.length > 200000) throw new Error("large");
  return JSON.parse(text) as unknown;
}

async function githubRaw(filePath: string, token: string) {
  const headers = { Accept: "application/vnd.github.raw", Authorization: `Bearer ${token}`, "User-Agent": "smithworks-cp" };
  const response = await fetch(`https://api.github.com/repos/${REPO}/contents/${filePath}?ref=main`, { headers, signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(String(response.status));
  const text = await response.text();
  if (text.length > 200000) throw new Error("large");
  return text;
}

async function releasesFromGitHub(token: string) {
  const listed = await readJson(`https://api.github.com/repos/${REPO}/contents/releases/published?ref=main`, token);
  if (!Array.isArray(listed)) return [] as Release[];
  const releases: Release[] = [];
  for (const entry of listed) {
    if (!entry || typeof entry !== "object") continue;
    const name = (entry as { name?: string }).name || "";
    if (!name.endsWith(".json")) continue;
    const parsed = parseRelease(JSON.parse(await githubRaw(`releases/published/${name}`, token)), true);
    if (parsed) releases.push(parsed);
  }
  return releases;
}

async function releasesFromCanonical(channel: ReleaseChannel) {
  if (channel !== "published") return [] as Release[];
  const base = process.env.APP_BASE_URL || "";
  let target = process.env.RELEASES_URL || CANONICAL;
  try {
    if (base && new URL(base).host === new URL(target).host) return [];
  } catch {
    return [];
  }
  const body = await readJson(target) as { releases?: unknown };
  if (!Array.isArray(body.releases)) return [];
  return body.releases.flatMap((entry) => {
    const parsed = parseRelease(entry, true);
    return parsed ? [parsed] : [];
  });
}

let cache: { at: number; key: string; releases: Release[]; remoteFailed: boolean } | null = null;

export function clearReleaseCache() {
  cache = null;
}

export async function loadReleaseCatalog(channel: ReleaseChannel, root = process.cwd()) {
  const local = readLocalReleases(root);
  const key = channel;
  if (cache && cache.key === key && Date.now() - cache.at < 5 * 60 * 1000) {
    return { releases: mergeReleases(local, cache.releases), remoteFailed: cache.remoteFailed };
  }
  const token = process.env.GITHUB_RELEASES_TOKEN || process.env.GITHUB_TOKEN || "";
  let remote: Release[] = [];
  let remoteFailed = false;
  if (token) {
    try {
      remote = mergeReleases(remote, await releasesFromGitHub(token));
    } catch {
      remoteFailed = channel === "published";
    }
  }
  try {
    remote = mergeReleases(remote, await releasesFromCanonical(channel));
    remoteFailed = false;
  } catch {
    if (channel === "published") remoteFailed = true;
  }
  cache = { at: Date.now(), key, releases: remote, remoteFailed };
  return { releases: mergeReleases(local, remote), remoteFailed };
}

export function backupFiles(root: string, files: string[], backupDir: string) {
  const missing: string[] = [];
  const saved: string[] = [];
  for (const file of files) {
    if (!writableReleaseFile(file)) throw new Error("That file cannot be backed up.");
    const source = path.resolve(root, file);
    const filesRoot = path.resolve(backupDir, "files");
    const target = path.resolve(filesRoot, file);
    if (!target.startsWith(filesRoot + path.sep) || !source.startsWith(path.resolve(root) + path.sep)) throw new Error("That file cannot be backed up.");
    saved.push(file);
    if (!fs.existsSync(source)) {
      missing.push(file);
      continue;
    }
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(source, target);
  }
  fs.mkdirSync(backupDir, { recursive: true });
  fs.writeFileSync(path.join(backupDir, "backup.json"), JSON.stringify({ files: saved, missing }));
}

export function restoreFiles(root: string, backupDir: string) {
  const record = JSON.parse(fs.readFileSync(path.join(backupDir, "backup.json"), "utf8")) as { files: string[]; missing: string[] };
  for (const file of record.files) {
    if (!writableReleaseFile(file)) throw new Error("That backup could not be restored.");
    const filesRoot = path.resolve(backupDir, "files");
    const source = path.resolve(filesRoot, file);
    const target = path.resolve(root, file);
    if (!target.startsWith(path.resolve(root) + path.sep) || !source.startsWith(filesRoot + path.sep)) throw new Error("That backup could not be restored.");
    if (record.missing.includes(file)) {
      if (fs.existsSync(target)) fs.rmSync(target);
      continue;
    }
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(source, target);
  }
}

export function writeReleaseFiles(root: string, files: Record<string, string>) {
  for (const [file, contents] of Object.entries(files)) {
    if (!writableReleaseFile(file)) throw new Error("This update needs a new application build. This screen cannot restart the site.");
    const target = path.resolve(root, file);
    if (!target.startsWith(path.resolve(root) + path.sep)) throw new Error("This update needs a new application build. This screen cannot restart the site.");
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, contents);
  }
}
