import { activeTheme, getSetting } from "@/lib/data/operations";
import { renderFooterMarkup } from "@/lib/footer-render";
import { footerContent, footerYear } from "@/lib/footer-module";
import { listMenus, menuForViewer } from "@/lib/menu";
import { loadSiteProfile } from "@/lib/site-profile";
import { siteTimeZone } from "@/lib/site-time";
import { brandAsset } from "@/lib/theme-brand";
import { withSiteTokens } from "@/lib/site-tokens";
import { readModuleFile } from "@/lib/theme-files";

export async function publicFooterHtml(themeKey: string, person: { id: string } | null) {
  let parsed: unknown = {};
  try {
    const raw = await getSetting("chrome_footer");
    parsed = raw ? JSON.parse(raw) : {};
  } catch {
    parsed = {};
  }
  const content = footerContent(parsed);
  if (!content.enabled) return "";
  const [site, zoneSetting, theme, menus] = await Promise.all([
    loadSiteProfile(),
    getSetting("site_timezone"),
    activeTheme(),
    listMenus(),
  ]);
  const settings = theme ? JSON.parse(theme.settings_json) as Record<string, string> : {};
  const chosen = menus.find((menu) => menu.id === content.menuId) || menus.find((menu) => menu.menu_key === "main") || menus[0];
  const menu = chosen ? await menuForViewer(chosen.id, person?.id || null) : [];
  return withSiteTokens(renderFooterMarkup(readModuleFile(themeKey, "footer", "html"), content, {
    icon: brandAsset(settings).one,
    siteName: site.name,
    year: footerYear(siteTimeZone(zoneSetting)),
    menu,
    signedIn: Boolean(person),
  }));
}
