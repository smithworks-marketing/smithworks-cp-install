import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { applyManifestPins } from "./raise-manifest-pins.mjs";

const root = process.cwd();
const published = JSON.parse(fs.readFileSync(path.join(root, "install", "published.json"), "utf8"));
const target = path.join(root, "install", "build.json");

function git(args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
}

try {
  const commit = git(["rev-parse", "HEAD"]);
  const dirty = git(["status", "--porcelain"]);
  const ahead = Boolean(dirty) || commit !== published.commit;
  fs.writeFileSync(target, `${JSON.stringify({ commit, publishedCommit: published.commit, ahead }, null, 2)}\n`);
} catch {
  fs.writeFileSync(target, `${JSON.stringify({ commit: "", publishedCommit: published.commit, ahead: published.ahead === true }, null, 2)}\n`);
}

applyManifestPins(root);
