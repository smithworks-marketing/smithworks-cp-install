import fs from "node:fs";
import path from "node:path";

export const CUSTOM_PARTS = ["modules", "themes", "extensions"] as const;
export type CustomPart = (typeof CUSTOM_PARTS)[number];

function outsideApp(resolved: string, app: string) {
  if (resolved === path.parse(resolved).root) return false;
  if (resolved === app || resolved.startsWith(app + path.sep)) return false;
  if (app.startsWith(resolved + path.sep)) return false;
  return true;
}

export function siteCustomRoot(cwd = process.cwd(), env = process.env.SITE_CUSTOM_DIR || "") {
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

export function customPartDirectory(root: string, part: CustomPart) {
  if (!root || !CUSTOM_PARTS.includes(part)) return "";
  const full = path.resolve(root, part);
  if (full !== path.join(path.resolve(root), part)) return "";
  return full;
}

export function ensureCustomDirectories(cwd = process.cwd(), env = process.env.SITE_CUSTOM_DIR || "") {
  const root = siteCustomRoot(cwd, env);
  if (!root) return "";
  fs.mkdirSync(root, { recursive: true, mode: 0o755 });
  for (const part of CUSTOM_PARTS) {
    const dir = customPartDirectory(root, part);
    if (!dir) continue;
    fs.mkdirSync(dir, { recursive: true, mode: 0o755 });
    if (!fs.readdirSync(dir).length) fs.writeFileSync(path.join(dir, ".gitkeep"), "", { mode: 0o644 });
  }
  return root;
}
