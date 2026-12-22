import fs from "node:fs";
import path from "node:path";
import { fontFactsFromFile, fontWeightFromStorage } from "@/lib/font-weight";
import { applyFontChoices, fontFaceCss, fontFamilyFromName, fontFamilyOf, requestedFaces, siteFontFaces, type FontFace } from "@/lib/fonts";
import { themeFields } from "@/lib/theme-fields";
import { buttonStyleVars, typeStyleVars } from "@/lib/theme-paints";
import { styleFromFields } from "@/lib/theme-style";

export function themeFontFiles(themeKey: string): FontFace[] {
  if (!/^[a-z0-9-]+$/.test(themeKey)) return [];
  const dir = path.join(process.cwd(), "themes", themeKey, "fonts");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((name) => /^[A-Za-z0-9][A-Za-z0-9 ._-]*\.woff2$/.test(name))
    .sort((a, b) => a.localeCompare(b))
    .map((name) => {
      const facts = fontFactsFromFile(path.join(dir, name));
      return {
        family: facts.family || fontFamilyFromName(name),
        href: `/theme-fonts/${themeKey}/${encodeURIComponent(name)}`,
        source: "theme" as const,
        weight: facts.weight,
      };
    });
}

export function fontCatalog(themeKey: string, files: Array<{ id: string; name: string; storage_key?: string; weight?: string }>) {
  return [...themeFontFiles(themeKey), ...siteFontFaces(files.map((file) => ({
    ...file,
    weight: file.weight || (file.storage_key && file.name.toLowerCase().endsWith(".woff2") ? fontWeightFromStorage(file.storage_key) : file.weight),
  })))];
}

export function themeFontPresentation(themeKey: string, stored: Record<string, string>, files: Array<{ id: string; name: string; storage_key?: string; weight?: string }>) {
  const faces = fontCatalog(themeKey, files);
  const fields = themeFields(themeKey).flatMap((group) => group.fields);
  const raw = styleFromFields(fields, stored);
  const values = fields.filter((field) => field.type === "font").map((field) => raw[`--${field.id.replace(/__/g, "-")}`] || "");
  const style = applyFontChoices(raw, faces, stored);
  return { style: { ...style, ...buttonStyleVars(style), ...typeStyleVars(style) }, fontCss: fontFaceCss(requestedFaces(faces, stored, values)) };
}

export function fontUsers(fileName: string, themes: Array<{ theme_key: string; settings_json: string }>) {
  if (!fileName.toLowerCase().endsWith(".woff2")) return [];
  const family = fontFamilyFromName(fileName).toLowerCase();
  const labels = new Set<string>();
  for (const theme of themes) {
    let stored: Record<string, string> = {};
    try {
      stored = JSON.parse(theme.settings_json) as Record<string, string>;
    } catch {
      stored = {};
    }
    for (const group of themeFields(theme.theme_key)) {
      for (const field of group.fields) {
        if (field.type !== "font") continue;
        const value = stored[field.id] || field.default || "";
        if (fontFamilyOf(value).toLowerCase() === family) labels.add(field.label.replace(/ \/ /g, " "));
      }
    }
  }
  return [...labels];
}
