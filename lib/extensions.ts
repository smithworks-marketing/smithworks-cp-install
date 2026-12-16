import fs from "node:fs";
import path from "node:path";

export type Extension = {
  id: string;
  name: string;
  summary: string;
  required: boolean;
  dependsOn: string[];
  configureHref?: string;
  routes: string[];
};

function readExtensionDir(dir: string): Array<Extension & { order: number }> {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (!entry.isDirectory()) return [];
    const file = path.join(dir, entry.name, "extension.json");
    if (!fs.existsSync(file)) return [];
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<Extension> & { order?: number };
    if (!parsed.id || !parsed.name || !parsed.summary || typeof parsed.required !== "boolean" || !Array.isArray(parsed.dependsOn) || !Array.isArray(parsed.routes)) return [];
    return [{
      id: parsed.id,
      name: parsed.name,
      summary: parsed.summary,
      required: parsed.required,
      dependsOn: parsed.dependsOn.filter((id) => typeof id === "string"),
      configureHref: parsed.configureHref,
      routes: parsed.routes.filter((route) => typeof route === "string"),
      order: parsed.order || 0,
    }];
  });
}

export const EXTENSIONS: Extension[] = [
  ...readExtensionDir(path.join(process.cwd(), "core", "extensions")),
  ...readExtensionDir(path.join(process.cwd(), "packages")),
].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name)).map(({ order: _order, ...extension }) => extension);

export function extensionById(id: string) {
  return EXTENSIONS.find((item) => item.id === id) || null;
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
