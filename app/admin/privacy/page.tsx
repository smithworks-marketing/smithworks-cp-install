import { PrivacyStudio } from "@/components/PrivacyStudio";
import { HeadingHelp } from "@/components/HeadingHelp";
import { loadPrivacySettings } from "@/lib/data/privacy";
import { activeTheme, listFontFiles } from "@/lib/data/operations";
import { requireStaff } from "@/lib/session";
import { publicBootstrapCss, themePublicCss } from "@/lib/theme-css";
import { DEFAULT_THEME_KEY } from "@/lib/theme-fields";
import { themeFontPresentation } from "@/lib/theme-fonts";

export default async function PrivacyPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { caps } = await requireStaff();
  const settings = await loadPrivacySettings();
  const theme = await activeTheme();
  const stored = theme ? JSON.parse(theme.settings_json) as Record<string, string> : {};
  const themeKey = theme?.theme_key || DEFAULT_THEME_KEY;
  const fonts = themeFontPresentation(themeKey, stored, await listFontFiles());
  return (
    <main className="editor-page">
      <HeadingHelp title="Privacy" text="The page on the right shows the notice for a signed-out visitor. Signing in accepts the terms, so a signed-in page never shows it. The notice also stays off after Accept is stored." />
      {error ? <p className="error">{error}</p> : null}
      <PrivacyStudio
        initial={settings}
        canManage={caps.has("privacy.manage")}
        bootstrapCss={publicBootstrapCss()}
        themeCss={themePublicCss(themeKey)}
        fontCss={fonts.fontCss}
        vars={Object.entries(fonts.style).flatMap(([name, value]) => typeof value === "string" && value ? [`${name}:${value}`] : []).join(";")}
      />
    </main>
  );
}
