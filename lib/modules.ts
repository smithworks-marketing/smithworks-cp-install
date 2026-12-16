import fs from "node:fs";
import path from "node:path";

export type CoreModule = { id: string; name: string };

export function coreModules(): CoreModule[] {
  const dir = path.join(process.cwd(), "core", "modules");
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
    .filter((module): module is CoreModule => Boolean(module))
    .sort((a, b) => a.name.localeCompare(b.name));
}
