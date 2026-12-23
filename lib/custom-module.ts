import { renderTemplate, type TemplateValue } from "@/lib/html-template";
import { extraModuleMarkup } from "@/lib/hooks/module-markup";
import { readModuleFile } from "@/lib/theme-files";

export function renderCustomModule(themeKey: string, moduleId: string, settings: unknown, preview = false) {
  const hooked = extraModuleMarkup(moduleId, settings, preview);
  if (hooked) return hooked;
  const source = readModuleFile(themeKey, moduleId, "html");
  if (!source.trim()) return "";
  const data = settings && typeof settings === "object" ? settings as Record<string, TemplateValue> : {};
  return renderTemplate(source, data);
}
