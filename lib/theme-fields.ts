import fs from "node:fs";
import path from "node:path";
import { applyFontChoices, type FontFace } from "@/lib/fonts";
import { styleFromFields, themeValue, type ThemeField, type ThemeGroup, type ThemeOption } from "@/lib/theme-style";

export type { ThemeField, ThemeGroup, ThemeOption };
export { themeValue };

export const DEFAULT_THEME_KEY = "forged";

export type ThemeInfo = { key: string; name: string; version: string };

export function themeInfo(themeKey: string): ThemeInfo | null {
  if (!/^[a-z0-9-]+$/.test(themeKey)) return null;
  const file = path.join(process.cwd(), "themes", themeKey, "theme.json");
  if (!fs.existsSync(file)) return null;
  const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<ThemeInfo>;
  if (parsed.key !== themeKey || !parsed.name) return null;
  return { key: themeKey, name: parsed.name, version: parsed.version || "0.1.0" };
}

export function themeLabel(key: string) {
  return themeInfo(key)?.name || key.replace(/(^|-)([a-z])/g, (_, gap: string, letter: string) => `${gap ? " " : ""}${letter.toUpperCase()}`);
}

export function themePackageKeys() {
  const dir = path.join(process.cwd(), "themes");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && themeInfo(entry.name))
    .map((entry) => entry.name);
}

export function themeFields(themeKey: string): ThemeGroup[] {
  if (!/^[a-z0-9-]+$/.test(themeKey)) return [];
  const file = path.join(process.cwd(), "themes", themeKey, "fields.json");
  if (!fs.existsSync(file)) return [];
  return (JSON.parse(fs.readFileSync(file, "utf8")) as { groups: ThemeGroup[] }).groups;
}

export function themeFieldIndex(themeKey: string) {
  const index = new Map<string, ThemeField>();
  for (const group of themeFields(themeKey)) {
    for (const field of group.fields) index.set(field.id, field);
  }
  return index;
}

export function copyThemeValues(from: Record<string, string>, targetTheme: string) {
  const index = themeFieldIndex(targetTheme);
  const copied: Record<string, string> = {};
  const skipped: string[] = [];
  for (const [key, value] of Object.entries(from)) {
    const field = index.get(key);
    if (!field) {
      skipped.push(key);
      continue;
    }
    copied[key] = value;
  }
  return { copied, skipped };
}

export function themeStyle(themeKey: string, stored: Record<string, string>, faces: FontFace[] = []) {
  const fields = themeFields(themeKey).flatMap((group) => group.fields);
  return applyFontChoices(styleFromFields(fields, stored), faces, stored);
}
