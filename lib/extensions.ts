import fs from "node:fs";
import path from "node:path";
import { siteCustomRoot } from "@/lib/custom-site";

export type ExtensionCategory = "Provided" | "Custom";

export type AiEnablement = {
  setupKey: string;
  training?: string;
};

export type Extension = {
  id: string;
  name: string;
  summary: string;
  required: boolean;
  dependsOn: string[];
  configureHref?: string;
  routes: string[];
  category: ExtensionCategory;
  aiEnablement?: AiEnablement;
};

function readEnablement(value: unknown): AiEnablement | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const parsed = value as { setupKey?: unknown; training?: unknown };
  if (typeof parsed.setupKey !== "string" || !/^[a-z0-9_]{1,64}$/.test(parsed.setupKey)) return undefined;
  const training = typeof parsed.training === "string" && /^[a-z0-9._-]{1,64}$/.test(parsed.training) ? parsed.training : undefined;
  return training ? { setupKey: parsed.setupKey, training } : { setupKey: parsed.setupKey };
}

function readExtensionDir(dir: string, category: ExtensionCategory): Array<Extension & { order: number; directory: string }> {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (!entry.isDirectory()) return [];
    const file = path.join(dir, entry.name, "extension.json");
    if (!fs.existsSync(file)) return [];
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<Extension> & { order?: number; aiEnablement?: unknown };
    if (!parsed.id || !parsed.name || !parsed.summary || typeof parsed.required !== "boolean" || !Array.isArray(parsed.dependsOn) || !Array.isArray(parsed.routes)) return [];
    return [{
      id: parsed.id,
      name: parsed.name,
      summary: parsed.summary,
      required: parsed.required,
      dependsOn: parsed.dependsOn.filter((id) => typeof id === "string"),
      configureHref: parsed.configureHref,
      routes: parsed.routes.filter((route) => typeof route === "string"),
      category,
      aiEnablement: readEnablement(parsed.aiEnablement),
      order: parsed.order || 0,
      directory: path.join(dir, entry.name),
    }];
  });
}

function extensionDirs() {
  const dirs: Array<{ dir: string; category: ExtensionCategory }> = [
    { dir: path.join(process.cwd(), "core", "extensions"), category: "Provided" },
    { dir: path.join(process.cwd(), "packages"), category: "Provided" },
    { dir: path.join(process.cwd(), "custom", "extensions"), category: "Custom" },
  ];
  const custom = siteCustomRoot();
  if (custom) dirs.push({ dir: path.join(custom, "extensions"), category: "Custom" });
  return dirs;
}

const LOADED = (() => {
  const byId = new Map<string, Extension & { order: number; directory: string }>();
  for (const source of extensionDirs()) {
    for (const extension of readExtensionDir(source.dir, source.category)) byId.set(extension.id, extension);
  }
  return [...byId.values()].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
})();

export const EXTENSIONS: Extension[] = LOADED.map(({ order: _order, directory: _directory, ...extension }) => extension);

export function extensionById(id: string) {
  return EXTENSIONS.find((item) => item.id === id) || null;
}

export function extensionDirectory(id: string) {
  return LOADED.find((item) => item.id === id)?.directory || "";
}

export function extensionForPath(pathname: string) {
  const matches = EXTENSIONS.flatMap((extension) => extension.routes.map((route) => ({ extension, route })));
  matches.sort((a, b) => b.route.length - a.route.length);
  return matches.find((item) => pathname === item.route || pathname.startsWith(`${item.route}/`))?.extension || null;
}

export function blockingDependents(id: string, enabled: ReadonlySet<string>) {
  const found: Extension[] = [];
  const seen = new Set<string>();
  function walk(target: string) {
    for (const extension of EXTENSIONS) {
      if (!enabled.has(extension.id) || extension.id === id || seen.has(extension.id)) continue;
      if (extension.dependsOn.includes(target)) {
        seen.add(extension.id);
        found.push(extension);
        walk(extension.id);
      }
    }
  }
  walk(id);
  return found;
}

export function disableBlock(id: string, enabled: ReadonlySet<string>) {
  const extension = extensionById(id);
  if (!extension || extension.required) return { reason: "required" as const, names: [] as string[] };
  const names = blockingDependents(id, enabled).map((item) => item.name);
  if (names.length) return { reason: "dependency" as const, names };
  return null;
}

export function dependencyClosure(id: string) {
  const ids: string[] = [];
  const seen = new Set<string>();
  function walk(current: string) {
    const extension = extensionById(current);
    if (!extension || seen.has(current)) return;
    seen.add(current);
    ids.push(current);
    for (const dependency of extension.dependsOn) walk(dependency);
  }
  walk(id);
  return ids;
}
