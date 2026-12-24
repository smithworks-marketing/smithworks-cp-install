import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { storePublishedCorePackage } from "@/lib/core-package";
import { ensurePublicInstallTag } from "@/lib/public-install-tag";
import { corePublishError } from "@/lib/release-history";
import { backupFiles, clearReleaseCache, readAhead, readLocalReleases, readPublishedPointer, restoreFiles } from "@/lib/status-files";
import { fileDigest, parseRelease, releaseFileProvesTheTag, releaseItemFiles, writableReleaseFile, type ItemKind, type Release, type ReleaseItem, type ReleaseLevel } from "@/lib/status";
export { releaseFileProvesTheTag };

const REPO = "smithworks-marketing/smithworks-cp";
const RELEASE_ID = /^[a-z0-9._-]{1,64}$/;

export type TagFile = { text: string } | { missing: true };
export type TagReader = (file: string, tag: string) => Promise<TagFile>;

export function isDevelopmentHost(baseUrl: string, hosts: string[]) {
  try {
    return hosts.includes(new URL(baseUrl).host);
  } catch {
    return false;
  }
}

function coordinatorPublish() {
  try {
    return new URL(process.env.APP_BASE_URL || "").host === "cp.smithworks.marketing";
  } catch {
    return false;
  }
}

export function developmentScreenOpen(baseUrl = process.env.APP_BASE_URL || "") {
  return isDevelopmentHost(baseUrl, readPublishedPointer().developmentHosts);
}

export function repositoryTokenSet() {
  return Boolean(process.env.GITHUB_RELEASES_TOKEN || process.env.GITHUB_TOKEN);
}

export function publishBlock(input: { level: ReleaseLevel; testing: boolean; token: boolean; tagExists: boolean; filesMatch: boolean }) {
  if (!input.token) return "This server cannot read the repository. A site can see an update and cannot apply it until a token is set.";
  if (input.testing && input.level === "major") return "Testing is on. A major release stays on this site. Record it as a minor or a patch, or turn testing off, before it can be published.";
  if (!input.tagExists) return "The tag for this version is not on the repository. Publish waits until that tag exists.";
  if (!input.filesMatch) return "The tag does not match the files tested on this server.";
  return "";
}

export function publishOffered(input: { level: ReleaseLevel; testing: boolean; token: boolean }) {
  return publishBlock({ ...input, tagExists: true, filesMatch: true }) === "";
}

export function publishRowOffered(input: { level: ReleaseLevel; testing: boolean; token: boolean; tagExists: boolean }) {
  return publishOffered(input) && input.tagExists;
}

export function updateWouldShow(installed: string, development: string) {
  const left = installed.split(".").map(Number);
  const right = development.split(".").map(Number);
  for (let index = 0; index < 3; index += 1) {
    if (left[index] !== right[index]) return left[index] < right[index];
  }
  return false;
}

function itemIsPublished(root: string, release: Release, item: ReleaseItem) {
  const id = itemReleaseId(release, item);
  if (!RELEASE_ID.test(id)) return false;
  const dir = path.resolve(root, "releases", "published");
  const file = path.join(dir, `${id}.json`);
  return file.startsWith(dir + path.sep) && fs.existsSync(file);
}

export function heldReleases(root = process.cwd()) {
  return readLocalReleases(root).flatMap((release) => {
    if (release.published) return [];
    const items = release.items.filter((item) => !itemIsPublished(root, release, item));
    if (!items.length) return [];
    return [{ ...release, items }];
  });
}

export function coreReleaseMissing(releases: Release[]) {
  return !releases.some((release) => release.items.some((item) => item.kind === "core"));
}

export function releaseFiles(release: Release) {
  return [...new Set([...release.items.flatMap((item) => item.files), ...release.migrations])];
}

const PROOF_DIRS = ["app", "components", "lib", "core", "migrations", "themes", "packages"];

export function testedSourceRoot(root = process.cwd()) {
  const last = path.resolve(root, "..", "..", "..", "last-source");
  if (fs.existsSync(path.join(last, "package.json")) && fs.existsSync(path.join(last, "install", "manifest.json"))) return last;
  return root;
}

export function proofFiles(root: string) {
  const found: string[] = [];
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) found.push(path.relative(root, full).split(path.sep).join("/"));
    }
  };
  for (const dir of PROOF_DIRS) walk(path.join(root, dir));
  return found.sort();
}

export function releaseNeedsBuild(release: Release) {
  return release.build || releaseFiles(release).some((file) => !writableReleaseFile(file));
}

export function releaseNeedsDatabase(release: Release) {
  return release.migrations.length > 0 || releaseFiles(release).some((file) => file.startsWith("migrations/"));
}

function itemDir(root: string, releaseId: string) {
  if (!RELEASE_ID.test(releaseId)) throw new Error("That release is not on this server.");
  const dir = path.resolve(root, "var", "development", "items", releaseId);
  const base = path.resolve(root, "var", "development", "items");
  if (!dir.startsWith(base + path.sep)) throw new Error("That release is not on this server.");
  return dir;
}

function snapshotDir(root: string, releaseId: string, name: "development" | "published") {
  return path.join(itemDir(root, releaseId), name);
}

type Phase = "trying" | "published-files";

export function tryPhase(root: string, releaseId: string): Phase | "" {
  const file = path.join(itemDir(root, releaseId), "state.json");
  if (!fs.existsSync(file)) return "";
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as { phase?: string };
    return parsed.phase === "trying" || parsed.phase === "published-files" ? parsed.phase : "";
  } catch {
    return "";
  }
}

function writePhase(root: string, releaseId: string, phase: Phase) {
  const dir = itemDir(root, releaseId);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "state.json"), JSON.stringify({ phase }));
}

function writeSnapshot(dir: string, files: Record<string, string>, missing: string[]) {
  const filesRoot = path.join(dir, "files");
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(filesRoot, { recursive: true });
  for (const [file, contents] of Object.entries(files)) {
    if (!writableReleaseFile(file)) throw new Error("That file cannot be saved.");
    const target = path.resolve(filesRoot, file);
    if (!target.startsWith(filesRoot + path.sep)) throw new Error("That file cannot be saved.");
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, contents);
  }
  fs.writeFileSync(path.join(dir, "backup.json"), JSON.stringify({ files: Object.keys(files), missing }));
}

function readSnapshotFile(dir: string, file: string) {
  const record = JSON.parse(fs.readFileSync(path.join(dir, "backup.json"), "utf8")) as { files: string[]; missing: string[] };
  if (record.missing.includes(file)) return { missing: true as const };
  const source = path.resolve(dir, "files", file);
  if (!source.startsWith(path.resolve(dir, "files") + path.sep)) throw new Error("That file cannot be read.");
  return { text: fs.readFileSync(source, "utf8") };
}

async function publishedSnapshot(root: string, releaseId: string, files: string[], tag: string, readTag: TagReader) {
  const saved: Record<string, string> = {};
  const missing: string[] = [];
  for (const file of files) {
    const found = await readTag(file, tag);
    if ("missing" in found) missing.push(file);
    else saved[file] = found.text;
  }
  writeSnapshot(snapshotDir(root, releaseId, "published"), saved, missing);
}

export async function tryDevelopment(root: string, release: Release, readTag: TagReader, tagReady: boolean) {
  if (release.published) throw new Error("That release is already published.");
  if (!tagReady) throw new Error("The published tag is not on the repository. Try waits until this server can read that tag.");
  if (releaseNeedsBuild(release)) throw new Error("This needs a new application build. Putting it back means deploying the published tag.");
  if (releaseNeedsDatabase(release)) throw new Error("Save a database copy before a release that changes the database. This screen does not try that release.");
  const files = releaseFiles(release);
  if (!files.length || files.some((file) => !writableReleaseFile(file))) throw new Error("That file cannot be tried.");
  const phase = tryPhase(root, release.id);
  if (phase === "published-files") {
    restoreFiles(root, snapshotDir(root, release.id, "development"));
    writePhase(root, release.id, "trying");
    return;
  }
  if (phase === "trying") return;
  const pointer = readPublishedPointer(root);
  backupFiles(root, files, snapshotDir(root, release.id, "development"));
  await publishedSnapshot(root, release.id, files, pointer.tag, readTag);
  writePhase(root, release.id, "trying");
}

export function backToPublished(root: string, releaseId: string) {
  if (tryPhase(root, releaseId) !== "trying") throw new Error("The published files have not been saved for this release.");
  restoreFiles(root, snapshotDir(root, releaseId, "published"));
  writePhase(root, releaseId, "published-files");
}

async function testedBytes(root: string, release: Release, file: string): Promise<TagFile> {
  const phase = tryPhase(root, release.id);
  if (phase) return readSnapshotFile(snapshotDir(root, release.id, "development"), file);
  const source = testedSourceRoot(root);
  const full = path.resolve(source, file);
  if (!full.startsWith(path.resolve(source) + path.sep)) throw new Error("That file cannot be read.");
  if (!fs.existsSync(full)) return { missing: true };
  return { text: fs.readFileSync(full, "utf8") };
}

async function firstUnmatchedFile(root: string, phaseRelease: Release, fileRelease: Release, readTag: TagReader) {
  const tag = `v${fileRelease.version}`;
  for (const file of releaseFiles(fileRelease)) {
    if (!releaseFileProvesTheTag(file)) continue;
    const tested = await testedBytes(root, phaseRelease, file);
    const tagged = await readTag(file, tag);
    if ("missing" in tested || "missing" in tagged) {
      if ("missing" in tested && "missing" in tagged) continue;
      return file;
    }
    if (tested.text !== tagged.text) return file;
  }
  return "";
}

async function firstUnmatchedProofFile(root: string, release: Release, readTag: TagReader) {
  const tag = `v${release.version}`;
  for (const file of proofFiles(testedSourceRoot(root))) {
    const tested = await testedBytes(root, release, file);
    const tagged = await readTag(file, tag);
    if ("missing" in tested || "missing" in tagged) return file;
    if (tested.text !== tagged.text) return file;
  }
  return "";
}

export async function filesMatchTag(root: string, release: Release, readTag: TagReader) {
  return (await firstUnmatchedFile(root, release, release, readTag)) === "";
}

const ITEM_KIND = new Set<ItemKind>(["core", "theme", "module", "extension"]);

export function itemReleaseId(release: Release, item: ReleaseItem) {
  const natural = item.kind === "core" ? `core-${item.version}` : `${item.id}-${item.version}`;
  if (natural !== release.id || release.items.length === 1) return natural;
  return `${item.kind}-${item.id}-${item.version}`;
}

function releaseRecord(release: Release, item: ReleaseItem, id: string) {
  const record: {
    id: string;
    version: string;
    level: Release["level"];
    storedLevel: Release["storedLevel"];
    importance: Release["importance"];
    migrations: string[];
    items: ReleaseItem[];
    runtime?: { next: string };
    digests?: Record<string, string>;
    texts?: Record<string, string>;
  } = {
    id,
    version: item.version,
    level: release.level,
    storedLevel: release.storedLevel,
    importance: item.importance || release.importance,
    migrations: item.kind === "core" ? release.migrations : [],
    items: [item],
  };
  if (release.runtime.next) record.runtime = { next: release.runtime.next };
  const keep = new Set([...item.files, ...(item.kind === "core" ? release.migrations : [])]);
  const digests: Record<string, string> = {};
  for (const file of keep) {
    const digest = release.digests[file];
    if (digest) digests[file] = digest;
  }
  if (Object.keys(digests).length) record.digests = digests;
  return record;
}

function writeHeld(root: string, release: Release, item: ReleaseItem, publishedId: string) {
  const heldDir = path.resolve(root, "releases", "held");
  const held = path.join(heldDir, `${release.id}.json`);
  if (!held.startsWith(heldDir + path.sep) || !fs.existsSync(held)) throw new Error("That release is not on this server.");
  const raw = JSON.parse(fs.readFileSync(held, "utf8")) as Record<string, unknown>;
  const items = Array.isArray(raw.items) ? raw.items.filter((entry) => {
    if (!entry || typeof entry !== "object") return false;
    const row = entry as { kind?: string; id?: string };
    return !(row.kind === item.kind && row.id === item.id);
  }) : [];
  if (!items.length) {
    fs.rmSync(held);
    return;
  }
  raw.items = items;
  if (item.kind === "core") raw.migrations = [];
  const files = items.flatMap((entry) => {
    const row = entry as { files?: unknown };
    return Array.isArray(row.files) ? row.files.filter((file): file is string => typeof file === "string") : [];
  });
  if (files.some((file) => !writableReleaseFile(file))) raw.build = true;
  else delete raw.build;
  let target = held;
  if (publishedId === release.id) {
    const nextId = `${release.id}-open`;
    if (!RELEASE_ID.test(nextId)) throw new Error("That release is not on this server.");
    raw.id = nextId;
    target = path.join(heldDir, `${nextId}.json`);
    if (fs.existsSync(target)) throw new Error("That release is already published.");
  }
  fs.writeFileSync(target, `${JSON.stringify(raw, null, 2)}\n`);
  if (target !== held) fs.rmSync(held);
}

export function fileVersionGap(root: string, item: ReleaseItem) {
  const file = item.kind === "module"
    ? `core/modules/${item.id}/module.json`
    : item.kind === "extension"
      ? `core/extensions/${item.id}/extension.json`
      : item.kind === "theme"
        ? `themes/${item.id}/theme.json`
        : "";
  if (!file) return "";
  if (!/^[a-z0-9-]+$/.test(item.id)) return `The version in ${file} is missing. This release is ${item.version}.`;
  const full = path.resolve(root, file);
  if (!full.startsWith(path.resolve(root) + path.sep) || !fs.existsSync(full)) return `The version in ${file} is missing. This release is ${item.version}.`;
  let version = "";
  try {
    const parsed = JSON.parse(fs.readFileSync(full, "utf8")) as { version?: unknown };
    version = typeof parsed.version === "string" ? parsed.version : "";
  } catch {
    version = "";
  }
  if (version !== item.version) return `The version in ${file} is ${version || "missing"}. This release is ${item.version}.`;
  return "";
}

export async function publishDevelopmentItem(root: string, release: Release, kind: string, id: string, readTag: TagReader, tagExists: boolean) {
  if (!ITEM_KIND.has(kind as ItemKind)) throw new Error("That release is not on this server.");
  const item = release.items.find((entry) => entry.kind === kind && entry.id === id);
  if (!item) throw new Error("That release is not on this server.");
  const gap = fileVersionGap(root, item);
  if (gap) throw new Error(gap);
  if (release.items.length === 1) return publishDevelopment(root, release, readTag, tagExists);
  const publishedId = itemReleaseId(release, item);
  if (!RELEASE_ID.test(publishedId)) throw new Error("That release is not on this server.");
  const publishedDir = path.resolve(root, "releases", "published");
  const published = path.join(publishedDir, `${publishedId}.json`);
  if (!published.startsWith(publishedDir + path.sep)) throw new Error("That release is not on this server.");
  if (fs.existsSync(published)) throw new Error("That release is already published.");
  const single = releaseRecord(release, item, publishedId);
  const texts: Record<string, string> = {};
  const digests = { ...(single.digests || {}) };
  for (const file of single.items[0].files) {
    const full = path.resolve(root, file);
    if (!full.startsWith(path.resolve(root) + path.sep) || !fs.existsSync(full)) throw new Error(`The tag does not match ${file} on this server.`);
    const text = fs.readFileSync(full, "utf8");
    texts[file] = text;
    digests[file] = fileDigest(text);
  }
  single.texts = texts;
  single.digests = digests;
  const parsed = parseRelease(single, false);
  if (!parsed) throw new Error("That release is not on this server.");
  const pointer = readPublishedPointer(root);
  const token = repositoryTokenSet();
  const blocked = publishBlock({ level: parsed.level, testing: pointer.testing, token, tagExists, filesMatch: true });
  if (blocked) throw new Error(blocked);
  const unmatched = await firstUnmatchedFile(root, release, parsed, readTag);
  if (unmatched) throw new Error(`The tag does not match ${unmatched} on this server.`);
  if (item.kind === "core" && coordinatorPublish()) {
    const problem = await corePublishError(testedSourceRoot(root), item.version, item.after, releaseItemFiles(parsed, parsed.items[0]));
    if (problem) throw new Error(problem);
  }
  if (item.kind === "core") await ensurePublicInstallTag(item.version, root);
  fs.mkdirSync(publishedDir, { recursive: true });
  fs.writeFileSync(published, `${JSON.stringify(single, null, 2)}\n`);
  try {
    writeHeld(root, release, item, publishedId);
  } catch (error) {
    fs.rmSync(published, { force: true });
    throw error;
  }
  if (item.kind === "core") {
    try {
      storePublishedCorePackage(item.version, root);
    } catch {
      // The download endpoint packs the published core again if this store misses.
    }
  }
  clearReleaseCache();
}

export async function publishDevelopment(root: string, release: Release, readTag: TagReader, tagExists: boolean) {
  if (release.published) throw new Error("That release is already published.");
  if (!RELEASE_ID.test(release.id)) throw new Error("That release is not on this server.");
  const pointer = readPublishedPointer(root);
  const token = repositoryTokenSet();
  const blocked = publishBlock({ level: release.level, testing: pointer.testing, token, tagExists, filesMatch: true });
  if (blocked) throw new Error(blocked);
  const unmatched = await firstUnmatchedFile(root, release, release, readTag);
  if (unmatched) throw new Error(`The tag does not match ${unmatched} on this server.`);
  if (release.build) {
    const proof = await firstUnmatchedProofFile(root, release, readTag);
    if (proof) throw new Error(`The tag does not match ${proof} on this server.`);
  }
  const core = release.items.find((item) => item.kind === "core");
  if (core && coordinatorPublish()) {
    const problem = await corePublishError(testedSourceRoot(root), core.version, core.after, releaseFiles(release));
    if (problem) throw new Error(problem);
  }
  const held = path.resolve(root, "releases", "held", `${release.id}.json`);
  const publishedDir = path.resolve(root, "releases", "published");
  const published = path.join(publishedDir, `${release.id}.json`);
  if (!held.startsWith(path.resolve(root, "releases", "held") + path.sep) || !fs.existsSync(held)) throw new Error("That release is not on this server.");
  if (release.items.some((item) => item.kind === "core")) await ensurePublicInstallTag(release.version, root);
  fs.mkdirSync(publishedDir, { recursive: true });
  fs.renameSync(held, published);
  if (release.items.some((item) => item.kind === "core")) {
    try {
      storePublishedCorePackage(release.version, root);
    } catch {
      // The download endpoint packs the published core again if this store misses.
    }
  }
  clearReleaseCache();
}

export function serverAhead(root = process.cwd()) {
  return readAhead(root);
}

export async function githubTagExists(tag: string) {
  const token = process.env.GITHUB_RELEASES_TOKEN || process.env.GITHUB_TOKEN || "";
  if (!token) return false;
  const response = await fetch(`https://api.github.com/repos/${REPO}/git/ref/tags/${encodeURIComponent(tag)}`, {
    headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}`, "User-Agent": "smithworks-cp" },
    signal: AbortSignal.timeout(8000),
  });
  return response.ok;
}

export function gitBlobSha(body: Buffer) {
  return createHash("sha1").update(`blob ${body.length}\0`).update(body).digest("hex");
}

const treeShas = new Map<string, Promise<Map<string, string>>>();

async function githubBlobShas(tag: string) {
  const token = process.env.GITHUB_RELEASES_TOKEN || process.env.GITHUB_TOKEN || "";
  if (!token) throw new Error("This server cannot read the repository. A site can see an update and cannot apply it until a token is set.");
  const response = await fetch(`https://api.github.com/repos/${REPO}/git/trees/${encodeURIComponent(tag)}?recursive=1`, {
    headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}`, "User-Agent": "smithworks-cp" },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error("This server cannot read the repository. A site can see an update and cannot apply it until a token is set.");
  const data = await response.json() as { truncated?: boolean; tree?: Array<{ path?: string; type?: string; sha?: string }> };
  if (data.truncated || !Array.isArray(data.tree)) throw new Error("This server cannot read the repository. A site can see an update and cannot apply it until a token is set.");
  const shas = new Map<string, string>();
  for (const entry of data.tree) {
    if (entry.type === "blob" && entry.path && entry.sha) shas.set(entry.path, entry.sha);
  }
  return shas;
}

export function githubTagReader(root = process.cwd()): TagReader {
  return async (file, tag) => {
    let pending = treeShas.get(tag);
    if (!pending) {
      pending = githubBlobShas(tag);
      treeShas.set(tag, pending);
    }
    const expected = (await pending).get(file);
    if (!expected) return { missing: true };
    const source = path.resolve(testedSourceRoot(root));
    const full = path.resolve(source, file);
    if (full !== path.join(source, file) || !fs.existsSync(full) || !fs.statSync(full).isFile()) return { missing: true };
    const body = fs.readFileSync(full);
    const text = body.toString("utf8");
    return { text: gitBlobSha(body) === expected ? text : `${text}\u0000` };
  };
}

export function databaseCopyDir(root = process.cwd()) {
  return path.join(root, "var", "development", "databases");
}

export function listDatabaseCopies(root = process.cwd()) {
  const dir = databaseCopyDir(root);
  if (!fs.existsSync(dir)) return [] as Array<{ id: string; created: string }>;
  return fs.readdirSync(dir).flatMap((id) => {
    const file = path.join(dir, id, "copy.json");
    if (!fs.existsSync(file)) return [];
    try {
      const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as { created?: string };
      return [{ id, created: typeof parsed.created === "string" ? parsed.created : "" }];
    } catch {
      return [];
    }
  }).sort((left, right) => right.created.localeCompare(left.created));
}

export async function saveDatabaseCopy(root: string, id: string, created: string) {
  if (!/^[a-z0-9-]{8,40}$/i.test(id)) throw new Error("That database copy could not be saved.");
  const dir = path.join(databaseCopyDir(root), id);
  fs.mkdirSync(dir, { recursive: true });
  const { dumpDatabase } = await import("@/lib/status-store");
  await dumpDatabase(path.join(dir, "database.sql"));
  fs.writeFileSync(path.join(dir, "copy.json"), JSON.stringify({ created }));
}

export async function restoreDatabaseCopy(root: string, id: string) {
  if (!/^[a-z0-9-]{8,40}$/i.test(id)) throw new Error("That database copy is not on this server.");
  const file = path.resolve(databaseCopyDir(root), id, "database.sql");
  const base = path.resolve(databaseCopyDir(root));
  if (!file.startsWith(base + path.sep) || !fs.existsSync(file)) throw new Error("That database copy is not on this server.");
  const { restoreDatabase } = await import("@/lib/status-store");
  await restoreDatabase(file);
}
