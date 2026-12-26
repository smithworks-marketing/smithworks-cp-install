import fs from "node:fs";
import path from "node:path";
import { activeTheme, getSetting, listFontFiles } from "@/lib/data/operations";
import { publicFooterHtml } from "@/lib/footer-public";
import { publicHeaderHtml } from "@/lib/header-public";
import { currentPerson } from "@/lib/session";
import { readChrome } from "@/lib/system-pages";
import { themePublicCss } from "@/lib/theme-css";
import { DEFAULT_THEME_KEY } from "@/lib/theme-fields";
import { themeFontPresentation } from "@/lib/theme-fonts";

export async function loadChromeStudio(kind: "header" | "footer") {
  const [theme, person, storedChrome, fontsFiles] = await Promise.all([
    activeTheme(),
    currentPerson(),
    getSetting(kind === "header" ? "chrome_header" : "chrome_footer"),
    listFontFiles(),
  ]);
  const themeKey = theme?.theme_key || DEFAULT_THEME_KEY;
  const settings = theme ? JSON.parse(theme.settings_json) as Record<string, string> : {};
  const fonts = themeFontPresentation(themeKey, settings, fontsFiles);
  const html = kind === "header"
    ? await publicHeaderHtml(themeKey, person)
    : await publicFooterHtml(themeKey, person);
  const vars = Object.entries(fonts.style).flatMap(([name, value]) => typeof value === "string" && value ? [`${name}:${value}`] : []).join(";");
  return {
    html,
    bootstrapCss: fs.readFileSync(path.join(process.cwd(), "core", "bootstrap-public.css"), "utf8"),
    themeCss: themePublicCss(themeKey),
    fontCss: fonts.fontCss,
    vars,
    initial: readChrome(storedChrome),
  };
}
