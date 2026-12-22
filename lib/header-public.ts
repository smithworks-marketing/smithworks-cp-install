import { cookies } from "next/headers";
import { bannerNotices, hiddenNoticeIds, newestNotices, NOTICE_COOKIE, siteToday } from "@/lib/announcements";
import { query } from "@/lib/data/db";
import { activeAnnouncements, activeTheme, announcementDismissedIds, getSetting, personInSystemGroup } from "@/lib/data/operations";
import { renderHeaderMarkup } from "@/lib/header-render";
import { signedInHomePath } from "@/lib/role-home";
import { headerContent, noticesForVisitor, type LogoPage } from "@/lib/header-module";
import { listMenus, menuForViewer } from "@/lib/menu";
import { brandAsset } from "@/lib/theme-brand";
import { withSiteTokens } from "@/lib/site-tokens";
import { readModuleFile } from "@/lib/theme-files";

export async function headerVisitor(personId: string | null) {
  if (!personId) return null;
  const staff = await personInSystemGroup(personId, "staff");
  const rows = await query<Array<{ email_verified: number }>>("SELECT email_verified FROM people WHERE id = ?", [personId]);
  return { staff, verified: Number(rows[0]?.email_verified) !== 0 };
}

export async function logoPages(): Promise<LogoPage[]> {
  const rows = await query<Array<{ id: string; title: string; status: string; slug: string; is_homepage: number }>>(
    "SELECT id, title, status, slug, is_homepage FROM pages WHERE company_id IS NULL AND status <> 'archived' ORDER BY title",
  );
  return rows.map((page) => ({
    id: page.id,
    title: page.title,
    status: page.status,
    path: page.is_homepage ? "/" : `/${page.slug}`,
  }));
}

export async function publicHeaderHtml(themeKey: string, person: { id: string } | null) {
  let parsed: unknown = {};
  try {
    const raw = await getSetting("chrome_header");
    parsed = raw ? JSON.parse(raw) : {};
  } catch {
    parsed = {};
  }
  const content = headerContent(parsed);
  if (!content.enabled) return "";
  const visitor = await headerVisitor(person?.id || null);
  const menus = await listMenus();
  const chosen = menus.find((menu) => menu.id === content.menuId) || menus.find((menu) => menu.menu_key === "main") || menus[0];
  const tree = chosen ? await menuForViewer(chosen.id, person?.id || null) : [];
  const zone = await getSetting("site_timezone");
  const day = siteToday(zone);
  const account = person?.id ? await announcementDismissedIds(person.id, day).catch(() => []) : [];
  const hidden = hiddenNoticeIds(account, (await cookies()).get(NOTICE_COOKIE)?.value, day);
  const notices = newestNotices(bannerNotices(noticesForVisitor(await activeAnnouncements().catch(() => []), visitor), hidden));
  const theme = await activeTheme();
  const settings = theme ? JSON.parse(theme.settings_json) as Record<string, string> : {};
  const brand = brandAsset(settings);
  const homeHref = person?.id ? await signedInHomePath(person.id) : "";
  return withSiteTokens(renderHeaderMarkup(readModuleFile(themeKey, "header", "html"), content, tree, notices, {
    logo: brand.light,
    text: brand.text || "Smithworks CP",
  }, { pages: await logoPages(), live: true, homeHref }));
}
