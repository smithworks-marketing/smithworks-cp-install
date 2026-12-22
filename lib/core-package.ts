import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { coreUpdaterScript, runningHostVersion } from "@/lib/core-backup";
import { coreUpdaterHome, hostLoginReady, selfUpdateScript } from "@/lib/core-host";
import { parseRelease } from "@/lib/status";

const VERSION = /^\d+\.\d+\.\d+$/;
const PACKAGE_ENTRIES = [
  "app",
  "components",
  "lib",
  "core",
  "themes",
  "packages",
  "migrations",
  "install",
  "scripts",
  "public",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "next.config.mjs",
  "middleware.ts",
  "instrumentation.ts",
  "instrumentation.node.ts",
  "VERSIONING.md",
];
const SKIP = new Set(["node_modules", ".next", ".git", "var"]);

export const CORE_PACKAGE_FOLDER = "core-packages";
export const CORE_PACKAGE_ORIGIN = "https://cp.smithworks.marketing";

export type CorePackageCheck = { ok: true; version: string } | { ok: false; reason: string };

export function siteBesideRoot(cwd = process.cwd()) {
  if (runningHostVersion(cwd)) return path.resolve(cwd, "..", "..", "..", "..");
  const updater = coreUpdaterScript(cwd);
  if (updater) return path.resolve(path.dirname(updater), "..");
  return path.resolve(cwd, "..");
}

export function corePackageFolder(cwd = process.cwd()) {
  return path.join(siteBesideRoot(cwd), CORE_PACKAGE_FOLDER);
}

export function corePackageName(version: string) {
  return `core-${version}.tar.gz`;
}

export function corePackageFile(version: string, cwd = process.cwd()) {
  return path.join(corePackageFolder(cwd), corePackageName(version));
}

export function corePackageDownloadUrl(version: string) {
  return `${CORE_PACKAGE_ORIGIN}/api/core-package?version=${encodeURIComponent(version)}`;
}

export function storedCorePackageFile(version: string, cwd = process.cwd()) {
  return path.join(coreUpdaterHome(cwd), "packages", corePackageName(version));
}

export function integratedCoreReady(cwd = process.cwd()) {
  return Boolean(hostLoginReady(cwd) || coreUpdaterScript(cwd));
}

export function packageApplyScript(cwd = process.cwd()) {
  const beside = path.join(coreUpdaterHome(cwd), "core-package-apply.mjs");
  if (fs.existsSync(beside)) return beside;
  const file = path.join(cwd, "scripts", "core-package-apply.mjs");
  return fs.existsSync(file) ? file : "";
}

export function ensureCorePackageFolder(cwd = process.cwd()) {
  const folder = corePackageFolder(cwd);
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
  return folder;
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

function sourceCore(root: string) {
  try {
    const parsed = JSON.parse(fs.readFileSync(path.join(root, "install", "manifest.json"), "utf8")) as { core?: unknown };
    return typeof parsed.core === "string" && VERSION.test(parsed.core) ? parsed.core : "";
  } catch {
    return "";
  }
}

function lastSourceRoot(cwd = process.cwd()) {
  const beside = path.resolve(cwd, "..", "..", "..", "last-source");
  return fs.existsSync(path.join(beside, "package.json")) ? beside : "";
}

function publishedCoreListedLocal(version: string, cwd = process.cwd()) {
  const dir = path.join(cwd, "releases", "published");
  if (!fs.existsSync(dir)) return false;
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith(".json")) continue;
    try {
      const release = parseRelease(JSON.parse(fs.readFileSync(path.join(dir, name), "utf8")), true);
      if (release?.items.some((item) => item.kind === "core" && item.id === "core" && item.version === version)) return true;
    } catch {
      continue;
    }
  }
  return false;
}

function coordinatorHost() {
  try {
    return new URL(process.env.APP_BASE_URL || "").host === "cp.smithworks.marketing";
  } catch {
    return false;
  }
}

function packageRoot(extracted: string) {
  if (fs.existsSync(path.join(extracted, "install", "manifest.json"))) return extracted;
  const names = fs.readdirSync(extracted).filter((name) => !name.startsWith("."));
  if (names.length === 1) {
    const nested = path.join(extracted, names[0]);
    if (fs.existsSync(path.join(nested, "install", "manifest.json"))) return nested;
  }
  return "";
}

export function inspectCorePackage(file: string, version: string): CorePackageCheck {
  if (!VERSION.test(version)) return { ok: false, reason: "That core version is not available." };
  if (!fs.existsSync(file)) {
    return { ok: false, reason: `The package is not in ${CORE_PACKAGE_FOLDER}. Download core ${version} and upload ${corePackageName(version)} to that folder beside this site.` };
  }
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "core-package-"));
  try {
    const extracted = spawnSync("tar", ["-xzf", file, "-C", work], { encoding: "utf8" });
    if (extracted.status !== 0) return { ok: false, reason: "The uploaded package could not be unpacked. This site is still on the installed version." };
    const root = packageRoot(work);
    if (!root) return { ok: false, reason: "The uploaded package is incomplete. This site is still on the installed version." };
    const found = sourceCore(root);
    const markerFile = path.join(root, "core-package.json");
    let marked = "";
    if (fs.existsSync(markerFile)) {
      try {
        const marker = JSON.parse(fs.readFileSync(markerFile, "utf8")) as { version?: unknown };
        if (typeof marker.version === "string") marked = marker.version;
      } catch {
        marked = "";
      }
    }
    if (found !== version && marked !== version) {
      return { ok: false, reason: `The uploaded package is not published core ${version}. This site is still on the installed version.` };
    }
    if (!fs.existsSync(path.join(root, "package.json"))) {
      return { ok: false, reason: "The uploaded package is incomplete. This site is still on the installed version." };
    }
    return { ok: true, version };
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

export function uploadedCorePackage(version: string, cwd = process.cwd()): CorePackageCheck {
  return inspectCorePackage(corePackageFile(version, cwd), version);
}

function packSource(source: string, version: string, destination: string) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "core-pack-"));
  try {
    for (const entry of PACKAGE_ENTRIES) {
      const from = path.join(source, entry);
      if (fs.existsSync(from)) copyTree(from, path.join(work, entry));
    }
    if (!fs.existsSync(path.join(work, "package.json")) || !fs.existsSync(path.join(work, "install", "manifest.json"))) {
      throw new Error("The published core package could not be packed.");
    }
    const manifest = JSON.parse(fs.readFileSync(path.join(work, "install", "manifest.json"), "utf8")) as { core?: unknown };
    manifest.core = version;
    fs.writeFileSync(path.join(work, "install", "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
    fs.writeFileSync(path.join(work, "core-package.json"), `${JSON.stringify({ version }, null, 2)}\n`);
    fs.mkdirSync(path.dirname(destination), { recursive: true, mode: 0o700 });
    const packed = spawnSync("tar", ["-czf", destination, "-C", work, "."], { encoding: "utf8" });
    if (packed.status !== 0 || !fs.existsSync(destination)) throw new Error("The published core package could not be packed.");
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

async function packPublicTag(version: string, destination: string) {
  const response = await fetch(`https://codeload.github.com/smithworks-marketing/smithworks-cp-install/tar.gz/refs/tags/v${version}`, {
    headers: { "user-agent": "smithworks-cp-updater" },
    redirect: "follow",
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) return false;
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "core-public-"));
  try {
    const archive = path.join(work, "tag.tar.gz");
    fs.writeFileSync(archive, Buffer.from(await response.arrayBuffer()));
    const extracted = path.join(work, "source");
    fs.mkdirSync(extracted);
    const unpacked = spawnSync("tar", ["-xzf", archive, "-C", extracted, "--strip-components=1"], { encoding: "utf8" });
    if (unpacked.status !== 0) return false;
    packSource(extracted, version, destination);
    return true;
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

export async function ensurePublishedCorePackage(version: string, cwd = process.cwd()) {
  if (!VERSION.test(version)) throw new Error("That core version is not available.");
  if (!coordinatorHost()) throw new Error("This server does not offer core packages.");
  if (!publishedCoreListedLocal(version, cwd)) throw new Error("That core version is not published.");
  const stored = storedCorePackageFile(version, cwd);
  if (fs.existsSync(stored)) return stored;
  if (await packPublicTag(version, stored)) return stored;
  const last = lastSourceRoot(cwd);
  if (last && fs.existsSync(path.join(last, "package.json"))) {
    packSource(last, version, stored);
    return stored;
  }
  throw new Error("That published core has no download package.");
}

export function storePublishedCorePackage(version: string, cwd = process.cwd()) {
  if (!VERSION.test(version) || !coordinatorHost()) return "";
  const stored = storedCorePackageFile(version, cwd);
  const last = lastSourceRoot(cwd);
  if (!last || !fs.existsSync(path.join(last, "package.json"))) return "";
  packSource(last, version, stored);
  return stored;
}

export function coreUpdateScript(cwd = process.cwd()) {
  if (hostLoginReady(cwd)) return selfUpdateScript(cwd);
  return coreUpdaterScript(cwd);
}
