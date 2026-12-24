import { activeTheme } from "@/lib/data/operations";
import { publicFooterHtml } from "@/lib/footer-public";
import { currentPerson } from "@/lib/session";
import { DEFAULT_THEME_KEY } from "@/lib/theme-fields";

export async function GlobalFooter() {
  const [theme, person] = await Promise.all([
    activeTheme(),
    currentPerson(),
  ]);
  const themeKey = theme?.theme_key || DEFAULT_THEME_KEY;
  const html = await publicFooterHtml(themeKey, person);
  if (!html) return null;
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}
