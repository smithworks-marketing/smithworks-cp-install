import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const VERSION = /^\d+\.\d+\.\d+$/;
const REPO = "smithworks-marketing/smithworks-cp";

export const HISTORY_DIRS = ["app", "components", "core", "install", "lib", "migrations", "packages", "public", "scripts", "tests", "themes"];
export const HISTORY_FILES = [
  ".gitignore",
  "README.md",
  "VERSIONING.md",
  "instrumentation.node.ts",
  "instrumentation.ts",
  "middleware.ts",
  "next-env.d.ts",
  "next.config.mjs",
  "package-lock.json",
  "package.json",
  "tsconfig.json",
];
const CLIENT_DIRS = ["app", "components", "core", "install", "lib", "migrations", "packages", "public", "scripts", "themes"];
const CLIENT_FILES = new Set(HISTORY_FILES);
const SKIP = new Set(["node_modules", ".next", ".git", "var"]);

export type HistoryRecord = {
  version: string;
  after: string;
  published: boolean;
  tag: string;
  previousTag: string;
  releases: Array<{ id: string; record: string; missing: boolean; named: string[] }>;
  added: string[];
  changed: string[];
  removed: string[];
  unnamed: string[];
  namedUnchanged: string[];
};

export type RequiredCapability = {
  id: string;
  message: string;
  holds: (root: string) => boolean;
};

function read(root: string, relative: string) {
  const full = path.join(root, relative);
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return "";
  return fs.readFileSync(full, "utf8");
}

export const REQUIRED_CAPABILITIES: RequiredCapability[] = [
  {
    id: "picture-stylesheet",
    message: "The public stylesheet does not include the picture frame styles. Publish stopped.",
    holds: (root) => read(root, "core/css/picture.css").includes(".public-frame .sw-picture") && read(root, "lib/theme-files.ts").includes("picture.css"),
  },
  {
    id: "height-px-edit",
    message: "Height (px) cannot be cleared and typed again. Publish stopped.",
    holds: (root) => read(root, "components/HeroEditor.tsx").includes("data-height-px") && read(root, "lib/hero.ts").includes("customHeightSaveError"),
  },
];

export function historyPath(version: string) {
  return `releases/history/${version}.json`;
}

export function clientFile(relative: string) {
  if (!relative || relative === "install/build.json" || relative.startsWith("releases/held/") || relative.startsWith("releases/published/") || relative.startsWith("custom/")) return false;
  if (relative.startsWith("releases/history/")) return true;
  if (CLIENT_FILES.has(relative)) return true;
  return CLIENT_DIRS.some((dir) => relative === dir || relative.startsWith(`${dir}/`));
}

export function historyFile(relative: string) {
  if (!relative || relative === "install/build.json" || relative.startsWith("releases/") || relative.startsWith("custom/")) return false;
  if (HISTORY_FILES.includes(relative)) return true;
  return HISTORY_DIRS.some((dir) => relative === dir || relative.startsWith(`${dir}/`));
}

function skipName(name: string) {
  return SKIP.has(name) || name === ".DS_Store" || name.startsWith("._");
}

export function listHistoryFiles(root: string) {
  const found: string[] = [];
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const name of fs.readdirSync(dir)) {
      if (skipName(name)) continue;
      const full = path.join(dir, name);
      const stat = fs.lstatSync(full);
      if (stat.isSymbolicLink()) continue;
      if (stat.isDirectory()) walk(full);
      else if (stat.isFile()) {
        const relative = path.relative(root, full).split(path.sep).join("/");
        if (historyFile(relative)) found.push(relative);
      }
    }
  };
  for (const dir of HISTORY_DIRS) walk(path.join(root, dir));
  for (const file of HISTORY_FILES) {
    if (fs.existsSync(path.join(root, file))) found.push(file);
  }
  return [...new Set(found)].sort();
}

export function fileDigest(root: string, relative: string) {
  return createHash("sha256").update(fs.readFileSync(path.join(root, relative))).digest("hex");
}

export function treeDigests(root: string) {
  const digests = new Map<string, string>();
  for (const file of listHistoryFiles(root)) digests.set(file, fileDigest(root, file));
  return digests;
}

export function compareTrees(previous: Map<string, string>, current: Map<string, string>) {
  const added: string[] = [];
  const changed: string[] = [];
  const removed: string[] = [];
  for (const file of current.keys()) {
    if (!previous.has(file)) added.push(file);
    else if (previous.get(file) !== current.get(file)) changed.push(file);
  }
  for (const file of previous.keys()) {
    if (!current.has(file)) removed.push(file);
  }
  return { added: added.sort(), changed: changed.sort(), removed: removed.sort() };
}

function namedFiles(root: string, version: string) {
  const releases: HistoryRecord["releases"] = [];
  const named = new Set<string>();
  const seen = new Set<string>();
  const dirs = [
    { dir: path.join(root, "releases", "published"), folder: "published" },
    { dir: path.join(root, "releases", "held"), folder: "held" },
  ];
  for (const entry of dirs) {
    if (!fs.existsSync(entry.dir)) continue;
    for (const name of fs.readdirSync(entry.dir)) {
      if (!name.endsWith(".json")) continue;
      const record = `releases/${entry.folder}/${name}`;
      let parsed: { id?: unknown; version?: unknown; items?: Array<{ files?: unknown }>; migrations?: unknown };
      try {
        parsed = JSON.parse(fs.readFileSync(path.join(entry.dir, name), "utf8")) as typeof parsed;
      } catch {
        continue;
      }
      if (parsed.version !== version) continue;
      const id = typeof parsed.id === "string" ? parsed.id : name.replace(/\.json$/, "");
      if (seen.has(id)) continue;
      seen.add(id);
      const files: string[] = [];
      for (const item of parsed.items || []) {
        if (!Array.isArray(item.files)) continue;
        for (const file of item.files) if (typeof file === "string") files.push(file);
      }
      if (Array.isArray(parsed.migrations)) {
        for (const file of parsed.migrations) if (typeof file === "string") files.push(file);
      }
      for (const file of files) named.add(file);
      releases.push({
        id,
        record,
        missing: false,
        named: [...new Set(files)].sort(),
      });
    }
  }
  releases.sort((left, right) => left.id.localeCompare(right.id));
  return { releases, named };
}

export function buildHistory(input: {
  version: string;
  after: string;
  published: boolean;
  previous: Map<string, string>;
  currentRoot: string;
  releases?: HistoryRecord["releases"];
  named?: Set<string>;
}) {
  const current = treeDigests(input.currentRoot);
  const diff = compareTrees(input.previous, current);
  const listed = input.releases && input.named ? { releases: input.releases, named: input.named } : namedFiles(input.currentRoot, input.version);
  const touched = [...diff.added, ...diff.changed];
  const unnamed = touched.filter((file) => clientFile(file) && !listed.named.has(file)).sort();
  const namedUnchanged = [...listed.named].filter((file) => clientFile(file) && current.get(file) === input.previous.get(file) && input.previous.has(file)).sort();
  const record: HistoryRecord = {
    version: input.version,
    after: input.after,
    published: input.published,
    tag: `v${input.version}`,
    previousTag: input.after ? `v${input.after}` : "",
    releases: listed.releases.length ? listed.releases : [{ id: "", record: "", missing: true, named: [] }],
    added: diff.added,
    changed: diff.changed,
    removed: diff.removed,
    unnamed,
    namedUnchanged,
  };
  return record;
}

export function writeHistory(root: string, record: HistoryRecord) {
  const dir = path.join(root, "releases", "history");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${record.version}.json`), `${JSON.stringify(record, null, 2)}\n`);
}

export function readHistory(root: string, version: string) {
  const file = path.join(root, "releases", "history", `${version}.json`);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf8")) as HistoryRecord;
}

function removedCapabilities(root: string, version: string) {
  const found = new Set<string>();
  for (const folder of ["held", "published"]) {
    const dir = path.join(root, "releases", folder);
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir)) {
      if (!name.endsWith(".json")) continue;
      try {
        const parsed = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8")) as { version?: unknown; removedCapabilities?: unknown };
        if (parsed.version !== version || !Array.isArray(parsed.removedCapabilities)) continue;
        for (const id of parsed.removedCapabilities) if (typeof id === "string") found.add(id);
      } catch {
        // A release record that cannot be read does not drop a required check.
      }
    }
  }
  return found;
}

export function requiredCapabilityError(root: string, version: string) {
  const removed = removedCapabilities(root, version);
  for (const capability of REQUIRED_CAPABILITIES) {
    if (removed.has(capability.id)) continue;
    if (!capability.holds(root)) return capability.message;
  }
  return "";
}

export function releaseHistoryError(root: string, version: string, previous: Map<string, string>, named: string[]) {
  const current = treeDigests(root);
  const diff = compareTrees(previous, current);
  const namedSet = new Set([...named, ...namedFiles(root, version).named]);
  const touched = [...diff.added, ...diff.changed];
  const unnamed = touched.find((file) => clientFile(file) && !namedSet.has(file));
  if (unnamed) return `This release does not name ${unnamed}. Publish stopped.`;
  const unchanged = named.find((file) => clientFile(file) && previous.has(file) && current.get(file) === previous.get(file));
  if (unchanged) return `This release names ${unchanged} and that file did not change. Publish stopped.`;
  const history = readHistory(root, version);
  if (!history) return `The release history for ${version} is missing. Publish stopped.`;
  const expected = buildHistory({
    version,
    after: history.after,
    published: history.published,
    previous,
    currentRoot: root,
  });
  const same = (left: string[], right: string[]) => left.length === right.length && left.every((file, index) => file === right[index]);
  if (!same(history.added, expected.added) || !same(history.changed, expected.changed) || !same(history.removed, expected.removed) || !same(history.unnamed, expected.unnamed)) {
    return `The release history for ${version} is not the same as the files on this server. Publish stopped.`;
  }
  return "";
}

function repositoryToken() {
  return process.env.GITHUB_RELEASES_TOKEN || process.env.GITHUB_TOKEN || "";
}

export async function readTagDigests(version: string) {
  if (!VERSION.test(version)) throw new Error("The previous version tag could not be read. Publish stopped.");
  const token = repositoryToken();
  if (!token) throw new Error("This server cannot read the repository. A site can see an update and cannot apply it until a token is set.");
  const response = await fetch(`https://api.github.com/repos/${REPO}/tarball/refs/tags/v${version}`, {
    headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "user-agent": "smithworks-cp" },
    redirect: "follow",
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error("The previous version tag could not be read. Publish stopped.");
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "release-history-"));
  try {
    const archive = path.join(work, "tag.tar.gz");
    fs.writeFileSync(archive, Buffer.from(await response.arrayBuffer()));
    const extracted = path.join(work, "extracted");
    fs.mkdirSync(extracted);
    const ran = spawnSync("tar", ["-xzf", archive, "-C", extracted], { encoding: "utf8" });
    if (ran.status !== 0) throw new Error("The previous version tag could not be read. Publish stopped.");
    const roots = fs.readdirSync(extracted);
    if (roots.length !== 1) throw new Error("The previous version tag could not be read. Publish stopped.");
    return treeDigests(path.join(extracted, roots[0]));
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

export async function corePublishError(root: string, version: string, after: string, named: string[]) {
  const capability = requiredCapabilityError(root, version);
  if (capability) return capability;
  if (!VERSION.test(after)) return "";
  const previous = await readTagDigests(after);
  return releaseHistoryError(root, version, previous, named);
}
