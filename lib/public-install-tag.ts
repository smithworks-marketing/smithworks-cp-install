import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const VERSION = /^\d+\.\d+\.\d+$/;
const PUBLIC_REPO = "smithworks-marketing/smithworks-cp-install";
const PUBLIC_ENTRIES = [
  ".gitignore",
  "README.md",
  "VERSIONING.md",
  "app",
  "components",
  "core",
  "custom",
  "install",
  "instrumentation.node.ts",
  "instrumentation.ts",
  "lib",
  "middleware.ts",
  "migrations",
  "next-env.d.ts",
  "next.config.mjs",
  "package-lock.json",
  "package.json",
  "packages",
  "public",
  "releases",
  "scripts",
  "themes",
  "tsconfig.json",
];
const SKIP = new Set(["node_modules", ".next", ".git", "var"]);

function coordinatorHost() {
  try {
    return new URL(process.env.APP_BASE_URL || "").host === "cp.smithworks.marketing";
  } catch {
    return false;
  }
}

function skipName(name: string) {
  return SKIP.has(name) || name === ".env" || name.startsWith(".env.") || name === ".DS_Store" || name.endsWith(".tsbuildinfo");
}

function copyTree(source: string, destination: string) {
  const stat = fs.lstatSync(source);
  if (stat.isSymbolicLink() || skipName(path.basename(source))) return;
  if (stat.isDirectory()) {
    fs.mkdirSync(destination, { recursive: true });
    for (const name of fs.readdirSync(source)) copyTree(path.join(source, name), path.join(destination, name));
    return;
  }
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
}

function lastSourceRoot(cwd = process.cwd()) {
  const beside = path.resolve(cwd, "..", "..", "..", "last-source");
  return fs.existsSync(path.join(beside, "package.json")) ? beside : "";
}

function sourceRoot(cwd = process.cwd()) {
  const last = lastSourceRoot(cwd);
  if (last) return last;
  return fs.existsSync(path.join(cwd, "package.json")) ? cwd : "";
}

function repositoryToken() {
  return process.env.GITHUB_RELEASES_TOKEN || process.env.GITHUB_TOKEN || "";
}

function publicInstallWriteToken(cwd: string) {
  const file = path.resolve(cwd, "..", "..", "..", "..", "core-updater", "public-install-token");
  if (file.startsWith(path.resolve(cwd, "..", "..", "..", "..") + path.sep) && fs.existsSync(file)) {
    const token = fs.readFileSync(file, "utf8").trim();
    if (token) return token;
  }
  return repositoryToken();
}

const READY_WAIT_MS = 60000;
const READY_POLL_MS = 2000;

async function publicText(file: string) {
  const response = await fetch(`https://raw.githubusercontent.com/${PUBLIC_REPO}/main/${file}`, {
    headers: { "user-agent": "smithworks-cp" },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("The public install pack could not be made. Publish stopped.");
  return response.text();
}

export async function publicInstallTagReady(version: string) {
  if (!VERSION.test(version)) return false;
  try {
    const response = await fetch(`https://codeload.github.com/${PUBLIC_REPO}/tar.gz/refs/tags/v${version}`, {
      headers: { "user-agent": "smithworks-cp-updater" },
      redirect: "follow",
      signal: AbortSignal.timeout(30000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

function pause(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function waitForPublicInstallTag(version: string, ready: (version: string) => Promise<boolean> = publicInstallTagReady, wait: (ms: number) => Promise<unknown> = pause, timeoutMs = READY_WAIT_MS, pollMs = READY_POLL_MS) {
  const deadline = Date.now() + timeoutMs;
  while (true) {
    if (await ready(version)) return true;
    if (Date.now() >= deadline) return false;
    await wait(pollMs);
  }
}

async function publicInstallTagOnRepository(version: string) {
  const token = repositoryToken();
  const headers: Record<string, string> = { Accept: "application/vnd.github+json", "user-agent": "smithworks-cp" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`https://api.github.com/repos/${PUBLIC_REPO}/git/ref/tags/v${version}`, {
    headers,
    signal: AbortSignal.timeout(15000),
  });
  if (response.status === 404) return false;
  if (!response.ok) throw new Error("The public install tag could not be created. Publish stopped.");
  return true;
}

function listedFiles(root: string) {
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const name of fs.readdirSync(dir)) {
      if (skipName(name)) continue;
      const full = path.join(dir, name);
      const stat = fs.lstatSync(full);
      if (stat.isSymbolicLink()) continue;
      if (stat.isDirectory()) walk(full);
      else if (stat.isFile()) found.push(path.relative(root, full).split(path.sep).join("/"));
    }
  };
  walk(root);
  return found.sort();
}

export function publicInstallTreesMatch(expected: string, actual: string) {
  const left = listedFiles(expected);
  const right = listedFiles(actual);
  if (left.length !== right.length || left.some((file, index) => file !== right[index])) return false;
  return left.every((file) => fs.readFileSync(path.join(expected, file)).equals(fs.readFileSync(path.join(actual, file))));
}

async function downloadPublicInstallTag(version: string, destination: string) {
  const response = await fetch(`https://codeload.github.com/${PUBLIC_REPO}/tar.gz/refs/tags/v${version}`, {
    headers: { "user-agent": "smithworks-cp-updater" },
    redirect: "follow",
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) return "";
  const archive = path.join(destination, "tag.tar.gz");
  fs.writeFileSync(archive, Buffer.from(await response.arrayBuffer()));
  const extracted = path.join(destination, "extracted");
  fs.mkdirSync(extracted, { recursive: true });
  const ran = spawnSync("tar", ["-xzf", archive, "-C", extracted], { encoding: "utf8" });
  if (ran.status !== 0) throw new Error("The public install tag could not be created. Publish stopped.");
  const roots = fs.readdirSync(extracted);
  if (roots.length !== 1) throw new Error("The public install tag could not be created. Publish stopped.");
  return path.join(extracted, roots[0]);
}

async function packedPublicInstallTree(version: string, cwd: string) {
  const source = sourceRoot(cwd);
  if (!source) throw new Error("The public install pack could not be made. Publish stopped.");
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "public-install-pack-"));
  const tree = path.join(work, "tree");
  packPublicInstallTree(source, version, tree, {
    readme: await publicText("README.md"),
    gitignore: await publicText(".gitignore"),
  }, cwd);
  return { work, tree };
}

async function publicInstallTagMatches(version: string, cwd: string) {
  const packed = await packedPublicInstallTree(version, cwd);
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "public-install-match-"));
  try {
    const downloaded = await downloadPublicInstallTag(version, work);
    if (!downloaded) return false;
    return publicInstallTreesMatch(packed.tree, downloaded);
  } finally {
    fs.rmSync(packed.work, { recursive: true, force: true });
    fs.rmSync(work, { recursive: true, force: true });
  }
}

export function missingPublicInstallFile(tree: string, version: string) {
  if (!VERSION.test(version)) return "the core version";
  const catalog = path.join(tree, "releases", "published", `core-${version}.json`);
  if (!fs.existsSync(catalog) || !fs.statSync(catalog).isFile()) return `releases/published/core-${version}.json`;
  let parsed: { items?: Array<{ files?: unknown }>; migrations?: unknown };
  try {
    parsed = JSON.parse(fs.readFileSync(catalog, "utf8")) as { items?: Array<{ files?: unknown }>; migrations?: unknown };
  } catch {
    return `releases/published/core-${version}.json`;
  }
  const names: string[] = [];
  for (const item of parsed.items || []) {
    if (!Array.isArray(item.files)) continue;
    for (const file of item.files) if (typeof file === "string") names.push(file);
  }
  if (Array.isArray(parsed.migrations)) {
    for (const file of parsed.migrations) if (typeof file === "string") names.push(file);
  }
  for (const file of names) {
    if (!file || file.startsWith("/") || file.split("/").includes("..")) return file || "a release file";
    const full = path.resolve(tree, file);
    if (full !== path.join(tree, file) || !fs.existsSync(full) || !fs.statSync(full).isFile()) return file;
  }
  return "";
}

export function packPublicInstallTree(source: string, version: string, destination: string, extras: { readme: string; gitignore: string }, cwd = process.cwd()) {
  if (!VERSION.test(version)) throw new Error("That core version is not available.");
  fs.mkdirSync(destination, { recursive: true });
  for (const entry of PUBLIC_ENTRIES) {
    if (entry === "README.md" || entry === ".gitignore") continue;
    const from = path.join(source, entry);
    if (fs.existsSync(from)) copyTree(from, path.join(destination, entry));
  }
  fs.writeFileSync(path.join(destination, "README.md"), extras.readme);
  fs.writeFileSync(path.join(destination, ".gitignore"), extras.gitignore);
  const publishedDir = path.join(destination, "releases", "published");
  const heldDir = path.join(destination, "releases", "held");
  fs.mkdirSync(publishedDir, { recursive: true });
  fs.mkdirSync(heldDir, { recursive: true });
  const livePublished = path.join(cwd, "releases", "published");
  if (fs.existsSync(livePublished)) {
    for (const name of fs.readdirSync(livePublished)) {
      if (!name.endsWith(".json")) continue;
      fs.copyFileSync(path.join(livePublished, name), path.join(publishedDir, name));
    }
  }
  const heldName = `core-${version}.json`;
  const heldCandidates = [
    path.join(cwd, "releases", "held", heldName),
    path.join(source, "releases", "held", heldName),
    path.join(cwd, "releases", "published", heldName),
    path.join(source, "releases", "published", heldName),
  ];
  const heldFile = heldCandidates.find((file) => fs.existsSync(file));
  if (!heldFile) throw new Error("The public install pack could not be made. Publish stopped.");
  fs.copyFileSync(heldFile, path.join(publishedDir, heldName));
  for (const name of fs.readdirSync(heldDir)) {
    if (name === ".gitkeep") continue;
    fs.rmSync(path.join(heldDir, name), { recursive: true, force: true });
  }
  if (!fs.existsSync(path.join(heldDir, ".gitkeep"))) fs.writeFileSync(path.join(heldDir, ".gitkeep"), "");
  const manifestFile = path.join(destination, "install", "manifest.json");
  if (!fs.existsSync(path.join(destination, "package.json")) || !fs.existsSync(manifestFile)) {
    throw new Error("The public install pack could not be made. Publish stopped.");
  }
  const manifest = JSON.parse(fs.readFileSync(manifestFile, "utf8")) as { core?: unknown };
  manifest.core = version;
  fs.writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
}

function gitAuthHeader(token: string) {
  return `AUTHORIZATION: basic ${Buffer.from(`x-access-token:${token}`).toString("base64")}`;
}

function runGit(args: string[], cwd: string, token = "") {
  const env = { ...process.env, GIT_TERMINAL_PROMPT: "0" };
  const gitArgs = token ? ["-c", `http.extraHeader=${gitAuthHeader(token)}`, ...args] : args;
  const ran = spawnSync("git", gitArgs, { cwd, encoding: "utf8", env });
  if (ran.status !== 0) {
    const detail = `${ran.stderr || ""}\n${ran.stdout || ""}`;
    if (/permission to .+ denied|returned error: 403/i.test(detail)) {
      throw new Error("The public install tag could not be created. The repository token can read that repository and cannot write a tag.");
    }
    if (args[0] === "push") throw new Error("The public install tag could not be pushed. Publish stopped.");
    throw new Error("The public install pack could not be made. Publish stopped.");
  }
  return ran.stdout;
}

async function createPublicInstallTag(version: string, cwd: string) {
  const token = repositoryToken();
  if (!token) throw new Error("This server cannot read the repository. A site can see an update and cannot apply it until a token is set.");
  const packed = await packedPublicInstallTree(version, cwd);
  try {
    const missing = missingPublicInstallFile(packed.tree, version);
    if (missing) throw new Error(`The public install pack is missing ${missing}. Publish stopped.`);
    runGit(["init"], packed.tree);
    runGit(["add", "-A"], packed.tree);
    runGit(["-c", "user.name=smithworks-cp", "-c", "user.email=smithworks-cp@users.noreply.github.com", "commit", "-m", `Record published core ${version} for public download and self-managed updates.`], packed.tree);
    runGit(["-c", "user.name=smithworks-cp", "-c", "user.email=smithworks-cp@users.noreply.github.com", "tag", "-a", `v${version}`, "-m", `Published core ${version}`], packed.tree);
    runGit(["push", `https://github.com/${PUBLIC_REPO}.git`, `refs/tags/v${version}`], packed.tree, publicInstallWriteToken(cwd));
  } finally {
    fs.rmSync(packed.work, { recursive: true, force: true });
  }
}

async function confirmPublicInstallTag(version: string, cwd: string) {
  if (!(await waitForPublicInstallTag(version))) {
    throw new Error("The public install tag is on the repository and cannot be downloaded yet. Publish stopped.");
  }
  if (!(await publicInstallTagMatches(version, cwd))) {
    throw new Error("The public install tag is already on the repository and is not the same as the files on this server.");
  }
  const packed = await packedPublicInstallTree(version, cwd);
  try {
    const missing = missingPublicInstallFile(packed.tree, version);
    if (missing) throw new Error(`The public install pack is missing ${missing}. Publish stopped.`);
  } finally {
    fs.rmSync(packed.work, { recursive: true, force: true });
  }
}

export async function ensurePublicInstallTag(version: string, cwd = process.cwd()) {
  if (!VERSION.test(version)) throw new Error("That core version is not available.");
  if (!coordinatorHost()) return;
  if (await publicInstallTagReady(version) || await publicInstallTagOnRepository(version)) {
    await confirmPublicInstallTag(version, cwd);
    return;
  }
  try {
    await createPublicInstallTag(version, cwd);
  } catch (error) {
    if (error instanceof Error && error.message.includes("cannot write a tag")) throw error;
    if (!(await publicInstallTagOnRepository(version))) throw error;
  }
  await confirmPublicInstallTag(version, cwd);
}
