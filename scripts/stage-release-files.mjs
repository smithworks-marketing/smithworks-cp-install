import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const standalone = path.resolve(root, ".next", "standalone");
if (!fs.existsSync(standalone)) {
  console.error("The standalone build is not there.");
  process.exit(1);
}

function listed(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((name) => name.endsWith(".json")).flatMap((name) => {
    const release = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"));
    const files = [];
    for (const item of release.items || []) for (const file of item.files || []) files.push(file);
    for (const file of release.migrations || []) files.push(file);
    return files;
  });
}

const files = [...new Set([
  ...listed(path.join(root, "releases", "held")),
  ...listed(path.join(root, "releases", "published")),
])];

for (const file of files) {
  if (!file || file.startsWith("/") || file.split("/").includes("..")) {
    console.error(`Refusing ${file}`);
    process.exit(1);
  }
  const source = path.resolve(root, file);
  if (source !== path.join(root, file) || !fs.existsSync(source) || !fs.statSync(source).isFile()) {
    console.error(`Missing ${file}`);
    process.exit(1);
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
