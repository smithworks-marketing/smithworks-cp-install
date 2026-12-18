import fs from "node:fs";
import path from "node:path";

const PARTS = ["modules", "themes", "extensions"] as const;

function outsideApp(resolved: string, app: string) {
  if (resolved === path.parse(resolved).root) return false;
  if (resolved === app || resolved.startsWith(app + path.sep)) return false;
  if (app.startsWith(resolved + path.sep)) return false;
  return true;
}

export function customDirectory(cwd = process.cwd(), env = process.env.SITE_CUSTOM_DIR || "") {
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

export function ensureCustomDirectories(cwd = process.cwd(), env = process.env.SITE_CUSTOM_DIR || "") {
  const root = customDirectory(cwd, env);
  if (!root) return "";
  fs.mkdirSync(root, { recursive: true, mode: 0o755 });
  for (const part of PARTS) {
    const dir = path.resolve(root, part);
    if (dir !== path.join(path.resolve(root), part)) continue;
    fs.mkdirSync(dir, { recursive: true, mode: 0o755 });
    if (!fs.readdirSync(dir).length) fs.writeFileSync(path.join(dir, ".gitkeep"), "", { mode: 0o644 });
  }
  return root;
}
