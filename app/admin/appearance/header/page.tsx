import { HeaderStudio } from "@/components/HeaderStudio";
import { HeadingHelp } from "@/components/HeadingHelp";
import { activeAnnouncements, activeTheme, getSetting, listFileFolders, listFontFiles, listLibraryFiles } from "@/lib/data/operations";
import { headerVisitor, logoPages } from "@/lib/header-public";
import { newestNotices, showsOnPages } from "@/lib/announcements";
import { headerContent, noticesForVisitor } from "@/lib/header-module";
import { listMenus, menuForViewer } from "@/lib/menu";
import { requireStaff } from "@/lib/session";
import { brandAsset } from "@/lib/theme-brand";
import { themePublicCss } from "@/lib/theme-css";
import { DEFAULT_THEME_KEY } from "@/lib/theme-fields";
import { themeFontPresentation } from "@/lib/theme-fonts";
import { readModuleFile } from "@/lib/theme-files";
import fs from "node:fs";
import path from "node:path";

export default async function HeaderAppearancePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { person, caps } = await requireStaff();
  const canDelete = caps.has("pages.draft") || caps.has("pages.publish");
  let stored: unknown = {};
  try {
    const raw = await getSetting("chrome_header");
    stored = raw ? JSON.parse(raw) : {};
  } catch {
    stored = {};
  }
  const content = headerContent(stored);
  const theme = await activeTheme();
  const themeStored = theme ? JSON.parse(theme.settings_json) as Record<string, string> : {};
  const themeKey = theme?.theme_key || DEFAULT_THEME_KEY;
  const fonts = themeFontPresentation(themeKey, themeStored, await listFontFiles());
  const files = (await listLibraryFiles()).filter((file) => String(file.mime).startsWith("image/"));
  const folders = await listFileFolders();
  const menus = await listMenus();
  const trees = Object.fromEntries(await Promise.all(menus.map(async (menu) => [menu.id, await menuForViewer(menu.id, person.id)])));
  const notices = noticesForVisitor(await activeAnnouncements().catch(() => []), await headerVisitor(person.id));
  const brand = brandAsset(themeStored);
  return (
    <main className="editor-page">
      <HeadingHelp title="Header" text="Shown on every public page. An active announcement prints above the logo. Admin screens keep the admin theme." />
      {error ? <p className="error">{error}</p> : null}
      <HeaderStudio
        initial={content}
        source={readModuleFile(themeKey, "header", "html")}
        menus={menus.map((menu) => ({ id: menu.id, name: menu.name }))}
        menuTrees={trees}
        pages={await logoPages()}
        notices={newestNotices(notices.filter(showsOnPages)).map((notice) => ({ id: notice.id, title: notice.title, body: notice.body, link_path: notice.link_path }))}
        brand={{ logo: brand.light, text: brand.text || "Smithworks CP" }}
        files={files.map((file) => ({ id: String(file.id), name: String(file.name), folderId: String(file.folder_id || ""), bytes: Number(file.bytes) }))}
        folders={folders.map((folder) => ({ id: String(folder.id), name: String(folder.name), parentId: String(folder.parent_id || "") }))}
        canDelete={canDelete}
        bootstrapCss={fs.readFileSync(path.join(process.cwd(), "core", "bootstrap-public.css"), "utf8")}
        themeCss={themePublicCss(themeKey)}
        fontCss={fonts.fontCss}
        moduleCss={readModuleFile(themeKey, "header", "css") + readModuleFile(themeKey, "hero", "css")}
        vars={Object.entries(fonts.style).flatMap(([name, value]) => typeof value === "string" && value ? [`${name}:${value}`] : []).join(";")}
      />
    </main>
  );
}
