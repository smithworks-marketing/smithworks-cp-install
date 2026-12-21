import { HeadingHelp } from "@/components/HeadingHelp";
import { ThemeEditor } from "@/components/ThemeEditor";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { themeAction } from "../actions";
import { activeTheme, ensureRootFolder, listFileFolders, listLibraryFiles, listThemes, themeByKey } from "@/lib/data/operations";
import { fontWeightFromStorage } from "@/lib/font-weight";
import { themeFontFiles } from "@/lib/theme-fonts";
import { requireStaff } from "@/lib/session";
import { publicBootstrapCss, themePublicCss } from "@/lib/theme-css";
import { DEFAULT_THEME_KEY, themeFields, themeInfo, themeLabel, themePackageKeys } from "@/lib/theme-fields";
import { readThemeCustomCss, themePageTemplates } from "@/lib/theme-files";

export default async function ThemePage({ searchParams }: { searchParams: Promise<{ error?: string; view?: string; group?: string }> }) {
  const query = await searchParams;
  const { caps } = await requireStaff();
  const theme = await activeTheme();
  const activeKey = theme?.theme_key || DEFAULT_THEME_KEY;
  const rows = await listThemes();
  const catalog = rows.map((item) => ({ key: item.theme_key, name: themeInfo(item.theme_key)?.name || item.name }));
  for (const key of themePackageKeys()) {
    if (!catalog.some((item) => item.key === key)) catalog.push({ key, name: themeLabel(key) });
  }
  catalog.sort((a, b) => a.name.localeCompare(b.name));
  const themeKey = catalog.some((item) => item.key === query.view) ? query.view! : activeKey;
  const opened = themeKey === activeKey ? theme : await themeByKey(themeKey);
  const stored = opened ? JSON.parse(opened.settings_json) as Record<string, string> : {};
  const groups = themeFields(themeKey);
  const [files, folders, branding, fontsFolder] = await Promise.all([
    listLibraryFiles(),
    listFileFolders(),
    ensureRootFolder("branding"),
    ensureRootFolder("fonts"),
  ]);
  const values: Record<string, string> = {};
  for (const group of groups) {
    for (const field of group.fields) values[field.id] = stored[field.id] || "";
  }
  if (!values.logoLight && /^[A-Za-z0-9_-]{8,}$/.test(stored.logoImage || "")) values.logoLight = stored.logoImage;
  return (
    <main className="editor-page">
      <HeadingHelp title="Theme" text="Active theme means the site is using it. Theme Switcher saves open changes before it opens another theme. Brand Kit holds the logos and icons. Edit Custom CSS opens custom-styles.css for the theme that is open." />
      {query.error ? <p className="error">{query.error}</p> : null}
      <div className="theme-identity">
        <div>
          <h2>{catalog.find((item) => item.key === themeKey)?.name || themeLabel(themeKey)}</h2>
          <p className="muted">Page templates: {themePageTemplates(themeKey).map((item) => item.name).join(", ") || "None"}</p>
        </div>
        {themeKey === activeKey ? <p className="theme-status">Active theme</p> : (
          <form action={themeAction}>
            <input type="hidden" name="action" value="activate" />
            <input type="hidden" name="theme" value={themeKey} />
            <button className="secondary" type="submit">Make this the active theme</button>
          </form>
        )}
        <ThemeSwitcher themes={catalog} current={themeKey} />
      </div>
      <ThemeEditor
        themeKey={themeKey}
        groups={groups}
        stored={values}
        legacy={{ logoImage: stored.logoImage || "", favicon: stored.favicon || "" }}
        files={files.map((file) => ({ id: String(file.id), name: String(file.name), folderId: String(file.folder_id || ""), bytes: Number(file.bytes), weight: String(file.name).toLowerCase().endsWith(".woff2") ? fontWeightFromStorage(String(file.storage_key)) : undefined }))}
        folders={folders.map((folder) => ({ id: String(folder.id), name: String(folder.name), parentId: String(folder.parent_id || "") }))}
        brandingId={branding.id}
        fontsId={fontsFolder.id}
        themeFaces={themeFontFiles(themeKey)}
        bootstrapCss={publicBootstrapCss()}
        themeCss={themePublicCss(themeKey)}
        customCss={readThemeCustomCss(themeKey)}
        canDelete={caps.has("pages.draft") || caps.has("pages.publish")}
        initialGroup={query.group || ""}
      />
    </main>
  );
}
