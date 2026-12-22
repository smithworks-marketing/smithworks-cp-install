import fs from "node:fs";
import path from "node:path";

function outsideApp(resolved, app) {
  if (resolved === path.parse(resolved).root) return false;
  if (resolved === app || resolved.startsWith(app + path.sep)) return false;
  if (app.startsWith(resolved + path.sep)) return false;
  return true;
}

function siteCustomRoot(cwd = process.cwd(), env = process.env.SITE_CUSTOM_DIR || "") {
  const app = path.resolve(cwd);
  if (env) {
    const resolved = path.resolve(env);
    return outsideApp(resolved, app) ? resolved : "";
  }
  const match = app.match(/^(.*\/domains\/[^/]+)\/hbuilds(?:\/|$)/);
  if (!match) return "";
  const resolved = path.join(match[1], "custom");
  return outsideApp(resolved, app) ? resolved : "";
}

function copyTree(from, to) {
  const stat = fs.statSync(from);
  if (stat.isDirectory()) {
    fs.mkdirSync(to, { recursive: true });
    for (const entry of fs.readdirSync(from)) copyTree(path.join(from, entry), path.join(to, entry));
    return;
  }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

const root = siteCustomRoot();
const extensions = root ? path.join(root, "extensions") : "";
if (extensions && fs.existsSync(extensions)) {
  for (const entry of fs.readdirSync(extensions, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const include = path.join(extensions, entry.name, "include");
    if (!fs.existsSync(include)) continue;
    copyTree(include, process.cwd());
  }
}
