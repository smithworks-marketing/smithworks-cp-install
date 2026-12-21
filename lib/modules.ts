import fs from "node:fs";
import path from "node:path";
import { siteCustomRoot } from "@/lib/custom-site";

export type CoreModule = { id: string; name: string };

function modulesIn(dir: string) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const file = path.join(dir, entry.name, "module.json");
      if (!fs.existsSync(file)) return null;
      const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<CoreModule>;
      if (!parsed.id || !parsed.name) return null;
      return { id: parsed.id, name: parsed.name };
    })
    .filter((module): module is CoreModule => Boolean(module));
}

export function coreModules(): CoreModule[] {
  const modules = new Map<string, CoreModule>();
  for (const module of modulesIn(path.join(process.cwd(), "core", "modules"))) modules.set(module.id, module);
  const custom = siteCustomRoot();
  if (custom) for (const module of modulesIn(path.join(custom, "modules"))) modules.set(module.id, module);
  return [...modules.values()].sort((a, b) => a.name.localeCompare(b.name));
}
