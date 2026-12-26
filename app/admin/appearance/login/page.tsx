import { LoginStudio } from "@/components/LoginStudio";
import { HeadingHelp } from "@/components/HeadingHelp";
import { activeTheme, getSetting, listFileFolders, listFontFiles, listLibraryFiles } from "@/lib/data/operations";
import { loginContent } from "@/lib/login-module";
import { requireStaff } from "@/lib/session";
import { themePublicCss } from "@/lib/theme-css";
import { DEFAULT_THEME_KEY } from "@/lib/theme-fields";
import { themeFontPresentation } from "@/lib/theme-fonts";
import { readModuleFile } from "@/lib/theme-files";
import fs from "node:fs";
import path from "node:path";

export default async function LoginAppearancePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { caps } = await requireStaff();
  const canDelete = caps.has("pages.draft") || caps.has("pages.publish");
  let stored: unknown = {};
  try {
    const raw = await getSetting("login_module");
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
      <HeadingHelp title="Login" text="The email and password fields stay as they are. Admin screens keep the admin theme." />
      {error ? <p className="error">{error}</p> : null}
      <LoginStudio
        initial={loginContent(stored)}
        source={readModuleFile(themeKey, "login", "html")}
        files={files.map((file) => ({ id: String(file.id), name: String(file.name), folderId: String(file.folder_id || ""), bytes: Number(file.bytes) }))}
        folders={folders.map((folder) => ({ id: String(folder.id), name: String(folder.name), parentId: String(folder.parent_id || "") }))}
        canDelete={canDelete}
        bootstrapCss={fs.readFileSync(path.join(process.cwd(), "core", "bootstrap-public.css"), "utf8")}
        themeCss={themePublicCss(themeKey)}
        fontCss={fonts.fontCss}
        moduleCss={readModuleFile(themeKey, "login", "css") + readModuleFile(themeKey, "hero", "css")}
        vars={Object.entries(fonts.style).flatMap(([name, value]) => typeof value === "string" && value ? [`${name}:${value}`] : []).join(";")}
      />
    </main>
  );
}
