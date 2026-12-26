import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const VERSION = /^\d+\.\d+\.\d+$/;

export function newerVersion(left, right) {
  if (!VERSION.test(left) || !VERSION.test(right)) return false;
  const a = left.split(".").map(Number);
  const b = right.split(".").map(Number);
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) return a[index] > b[index];
  }
  return false;
}

export function raiseManifestPins(manifest, versions) {
  const next = structuredClone(manifest);
  // A core update writes the version being installed. A newer published catalog on the same pack must not raise that recorded core.
  if (next.theme && versions.themes) {
    const theme = versions.themes[next.theme.id];
    if (theme && newerVersion(theme, next.theme.version)) next.theme.version = theme;
  }
  for (const row of next.extensions || []) {
    const version = versions.extensions?.[row.id];
    if (version && newerVersion(version, row.version)) row.version = version;
  }
  for (const row of next.modules || []) {
    const version = versions.modules?.[row.id];
    if (version && newerVersion(version, row.version)) row.version = version;
  }
  return next;
}

export function versionsOnDisk(root) {
  return {
    core: publishedCoreVersion(root),
    themes: themeVersions(root),
    extensions: extensionVersions(root),
    modules: moduleVersions(root),
  };
}

export function applyManifestPins(root = process.cwd()) {
  const file = path.join(root, "install", "manifest.json");
  const manifest = JSON.parse(fs.readFileSync(file, "utf8"));
  const next = raiseManifestPins(manifest, versionsOnDisk(root));
  const text = `${JSON.stringify(next, null, 2)}\n`;
  if (text !== fs.readFileSync(file, "utf8")) fs.writeFileSync(file, text);
  return next;
}

function publishedCoreVersion(root) {
  const dir = path.join(root, "releases", "published");
  if (!fs.existsSync(dir)) return "";
  let version = "";
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith(".json")) continue;
    const release = readJson(path.join(dir, name));
    for (const item of release?.items || []) {
      if (item?.kind === "core" && item.id === "core" && typeof item.version === "string" && (!version || newerVersion(item.version, version))) version = item.version;
    }
  }
  return version;
}

function themeVersions(root) {
  const dir = path.join(root, "themes");
  const versions = {};
  if (!fs.existsSync(dir)) return versions;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const theme = readJson(path.join(dir, entry.name, "theme.json"));
    const id = typeof theme?.key === "string" ? theme.key : entry.name;
    if (typeof theme?.version === "string") versions[id] = theme.version;
  }
  return versions;
}

function extensionVersions(root) {
  const versions = {};
  for (const dir of [path.join(root, "core", "extensions"), path.join(root, "packages")]) collectExtensions(dir, versions);
  return versions;
}

function collectExtensions(dir, versions) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const extension = readJson(path.join(dir, entry.name, "extension.json"));
    if (typeof extension?.id === "string" && typeof extension.version === "string") versions[extension.id] = extension.version;
  }
}

function moduleVersions(root) {
  const versions = {};
  collectModules(path.join(root, "core", "modules"), versions);
  const themes = path.join(root, "themes");
  if (fs.existsSync(themes)) {
    for (const entry of fs.readdirSync(themes, { withFileTypes: true })) {
      if (entry.isDirectory()) collectModules(path.join(themes, entry.name, "modules"), versions);
    }
  }
  return versions;
}

function collectModules(dir, versions) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const module = readJson(path.join(dir, entry.name, "module.json"));
    if (typeof module?.id !== "string" || typeof module.version !== "string") continue;
    if (!versions[module.id] || newerVersion(module.version, versions[module.id])) versions[module.id] = module.version;
  }
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) applyManifestPins();
