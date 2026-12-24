import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const standalone = path.resolve(root, ".next", "standalone");
if (!fs.existsSync(standalone)) {
  console.error("The standalone build is not there.");
  process.exit(1);
}

function readReleases(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((name) => name.endsWith(".json")).map((name) => JSON.parse(fs.readFileSync(path.join(dir, name), "utf8")));
}

function versionRank(value) {
  const parts = String(value || "").split(".").map((part) => Number(part) || 0);
  return parts[0] * 1000000 + (parts[1] || 0) * 1000 + (parts[2] || 0);
}

function manifestCore() {
  const file = path.join(root, "install", "manifest.json");
  if (!fs.existsSync(file)) return "";
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    return typeof parsed.core === "string" ? parsed.core : "";
  } catch {
    return "";
  }
}

function currentReleaseFiles(releases, coreLimit) {
  const newest = new Map();
  for (const release of releases) {
    for (const item of release.items || []) {
      if (item.kind === "core" && coreLimit && versionRank(item.version) > versionRank(coreLimit)) continue;
      const key = `${item.kind}:${item.id}`;
      const rank = versionRank(item.version);
      const files = [...(item.files || [])];
      if (item.kind === "core") files.push(...(release.migrations || []));
      const current = newest.get(key);
      if (!current || rank >= current.rank) newest.set(key, { rank, files });
    }
  }
  return new Set([...newest.values()].flatMap((entry) => entry.files));
}

const releases = [...readReleases(path.join(root, "releases", "held")), ...readReleases(path.join(root, "releases", "published"))];
const required = currentReleaseFiles(releases, manifestCore());
const files = [...new Set(releases.flatMap((release) => {
  const names = [];
  for (const item of release.items || []) for (const file of item.files || []) names.push(file);
  for (const file of release.migrations || []) names.push(file);
  return names;
}))];

for (const file of files) {
  if (!file || file.startsWith("/") || file.split("/").includes("..")) {
    console.error(`Refusing ${file}`);
    process.exit(1);
  }
  const source = path.resolve(root, file);
  if (source !== path.join(root, file) || !fs.existsSync(source) || !fs.statSync(source).isFile()) {
    if (required.has(file)) {
      console.error(`Missing ${file}`);
      process.exit(1);
    }
    continue;
  }
  const target = path.resolve(standalone, file);
  const inside = target.startsWith(standalone + path.sep) || path.dirname(target) === standalone;
  if (!inside || target !== path.join(standalone, file)) {
    console.error(`Refusing ${file}`);
    process.exit(1);
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(source, target);
}
