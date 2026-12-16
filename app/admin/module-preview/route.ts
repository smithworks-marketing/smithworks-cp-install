import { activeTheme, listFontFiles } from "@/lib/data/operations";
import { currentPerson } from "@/lib/session";
import { publicBootstrapCss, themePublicCss } from "@/lib/theme-css";
import { DEFAULT_THEME_KEY } from "@/lib/theme-fields";
import { themeFontPresentation } from "@/lib/theme-fonts";

export async function GET() {
  const person = await currentPerson();
  if (!person) return new Response("", { status: 401 });
  const theme = await activeTheme();
  const stored = theme ? JSON.parse(String(theme.settings_json || "{}")) as Record<string, string> : {};
  const themeKey = theme?.theme_key || DEFAULT_THEME_KEY;
  const fonts = themeFontPresentation(themeKey, stored, await listFontFiles());
  const css = `${publicBootstrapCss()}\n${fonts.fontCss}\n${themePublicCss(themeKey)}\nbody{margin:0}`;
  return new Response(css, {
    headers: {
      "content-type": "text/css; charset=utf-8",
      "cache-control": "private, max-age=60",
    },
  });
}
