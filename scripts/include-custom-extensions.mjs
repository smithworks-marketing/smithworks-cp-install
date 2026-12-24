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

function namedHooks(app) {
  const file = path.join(app, "install", "custom-hooks.json");
  if (!fs.existsSync(file)) return new Set();
  const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
  return new Set(Array.isArray(parsed) ? parsed.map((item) => String(item)) : []);
}

function walkFiles(from, prefix, found) {
  const stat = fs.statSync(from);
  if (stat.isDirectory()) {
    for (const entry of fs.readdirSync(from)) walkFiles(path.join(from, entry), prefix ? `${prefix}/${entry}` : entry, found);
    return;
  }
  found.push(prefix);
}

function copyFile(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

const app = process.cwd();
const root = siteCustomRoot();
const extensions = root ? path.join(root, "extensions") : "";
if (extensions && fs.existsSync(extensions)) {
  const hooks = namedHooks(app);
  const copied = new Set();
  for (const entry of fs.readdirSync(extensions, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const include = path.join(extensions, entry.name, "include");
    if (!fs.existsSync(include)) continue;
    const files = [];
    walkFiles(include, "", files);
    for (const relative of files) {
      const dest = path.join(app, relative);
      const exists = fs.existsSync(dest);
      if (copied.has(relative)) {
        throw new Error(`One include path belongs to one extension: ${relative}`);
      }
      if (exists && !hooks.has(relative)) {
        throw new Error(`An include file cannot replace a core file: ${relative}`);
      }
      copyFile(path.join(include, relative), dest);
      copied.add(relative);
    }
  }
}
