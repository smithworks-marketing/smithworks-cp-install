import { UnsubscribeStudio } from "@/components/UnsubscribeStudio";
import { HeadingHelp } from "@/components/HeadingHelp";
import { activeTheme, getSetting, listFileFolders, listFontFiles, listLibraryFiles } from "@/lib/data/operations";
import { requireStaff } from "@/lib/session";
import { themePublicCss } from "@/lib/theme-css";
import { DEFAULT_THEME_KEY } from "@/lib/theme-fields";
import { themeFontPresentation } from "@/lib/theme-fonts";
import { readModuleFile } from "@/lib/theme-files";
import { unsubscribeContent } from "@/lib/unsubscribe-module";
import fs from "node:fs";
import path from "node:path";
import { notFound } from "next/navigation";

export default async function UnsubscribeAppearancePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { caps } = await requireStaff();
  if (!caps.has("install.settings")) notFound();
  const canDelete = caps.has("pages.draft") || caps.has("pages.publish");
  let stored: unknown = {};
  try {
    const raw = await getSetting("unsubscribe_module");
    stored = raw ? JSON.parse(raw) : {};
  } catch {
    stored = {};
  }
  const theme = await activeTheme();
  const themeStored = theme ? JSON.parse(theme.settings_json) as Record<string, string> : {};
  const themeKey = theme?.theme_key || DEFAULT_THEME_KEY;
  const fonts = themeFontPresentation(themeKey, themeStored, await listFontFiles());
  const files = (await listLibraryFiles()).filter((file) => String(file.mime).startsWith("image/"));
  const folders = await listFileFolders();
  return (
    <main className="editor-page">
      <HeadingHelp title="Unsubscribe" text="This is the page an unsubscribe link opens. The module sets the heading, the introduction, the button, and the layout. The choices on the form come from Subscriptions. The address is reserved." />
      {error ? <p className="error">{error}</p> : null}
      <UnsubscribeStudio
        initial={unsubscribeContent(stored)}
        source={readModuleFile(themeKey, "unsubscribe", "html")}
        files={files.map((file) => ({ id: String(file.id), name: String(file.name), folderId: String(file.folder_id || ""), bytes: Number(file.bytes) }))}
        folders={folders.map((folder) => ({ id: String(folder.id), name: String(folder.name), parentId: String(folder.parent_id || "") }))}
        canDelete={canDelete}
        bootstrapCss={fs.readFileSync(path.join(process.cwd(), "core", "bootstrap-public.css"), "utf8")}
        themeCss={themePublicCss(themeKey)}
        fontCss={fonts.fontCss}
        moduleCss={readModuleFile(themeKey, "unsubscribe", "css") + readModuleFile(themeKey, "hero", "css")}
        vars={Object.entries(fonts.style).flatMap(([name, value]) => typeof value === "string" && value ? [`${name}:${value}`] : []).join(";")}
      />
    </main>
  );
}
