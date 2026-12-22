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

async function publicText(file: string) {
  const response = await fetch(`https://raw.githubusercontent.com/${PUBLIC_REPO}/main/${file}`, {
    headers: { "user-agent": "smithworks-cp" },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("The public install tag could not be created. Publish stopped.");
  return response.text();
}

export async function publicInstallTagReady(version: string) {
  if (!VERSION.test(version)) return false;
  const response = await fetch(`https://codeload.github.com/${PUBLIC_REPO}/tar.gz/refs/tags/v${version}`, {
    headers: { "user-agent": "smithworks-cp-updater" },
    redirect: "follow",
    signal: AbortSignal.timeout(30000),
  });
  return response.ok;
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
  if (!heldFile) throw new Error("The public install tag could not be created. Publish stopped.");
  fs.copyFileSync(heldFile, path.join(publishedDir, heldName));
  for (const name of fs.readdirSync(heldDir)) {
    if (name === ".gitkeep") continue;
    fs.rmSync(path.join(heldDir, name), { recursive: true, force: true });
  }
  if (!fs.existsSync(path.join(heldDir, ".gitkeep"))) fs.writeFileSync(path.join(heldDir, ".gitkeep"), "");
  const manifestFile = path.join(destination, "install", "manifest.json");
  if (!fs.existsSync(path.join(destination, "package.json")) || !fs.existsSync(manifestFile)) {
    throw new Error("The public install tag could not be created. Publish stopped.");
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
    throw new Error("The public install tag could not be created. Publish stopped.");
  }
  return ran.stdout;
}

async function createPublicInstallTag(version: string, cwd: string) {
  const token = repositoryToken();
  if (!token) throw new Error("This server cannot read the repository. A site can see an update and cannot apply it until a token is set.");
  const source = sourceRoot(cwd);
  if (!source) throw new Error("The public install tag could not be created. Publish stopped.");
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "public-install-tag-"));
  try {
    const tree = path.join(work, "tree");
    packPublicInstallTree(source, version, tree, {
      readme: await publicText("README.md"),
      gitignore: await publicText(".gitignore"),
    }, cwd);
    runGit(["init"], tree);
    runGit(["add", "-A"], tree);
    runGit(["-c", "user.name=smithworks-cp", "-c", "user.email=smithworks-cp@users.noreply.github.com", "commit", "-m", `Record published core ${version} for public download and self-managed updates.`], tree);
    runGit(["-c", "user.name=smithworks-cp", "-c", "user.email=smithworks-cp@users.noreply.github.com", "tag", "-a", `v${version}`, "-m", `Published core ${version}`], tree);
    runGit(["push", `https://github.com/${PUBLIC_REPO}.git`, `refs/tags/v${version}`], tree, publicInstallWriteToken(cwd));
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

export async function ensurePublicInstallTag(version: string, cwd = process.cwd()) {
  if (!VERSION.test(version)) throw new Error("That core version is not available.");
  if (!coordinatorHost()) return;
  if (await publicInstallTagReady(version)) return;
  await createPublicInstallTag(version, cwd);
  if (!(await publicInstallTagReady(version))) throw new Error("The public install tag could not be created. Publish stopped.");
}
