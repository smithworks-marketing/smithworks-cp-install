import { notFound, redirect } from "next/navigation";
import { PanelDefaultStudio } from "@/components/PanelDefaultStudio";
import { getPanel } from "@/lib/data/panels";
import { activeTheme, listFiles, scopeCompanyIds } from "@/lib/data/operations";
import { listTemplates } from "@/lib/data/templates";
import { query } from "@/lib/data/db";
import { assertExtensionEnabled } from "@/lib/extension-state";
import { requireStaff } from "@/lib/session";
import { loadStudioNotices } from "@/lib/dashboard-view";
import { studioAssets } from "@/lib/studio-assets";
import { DEFAULT_THEME_KEY, themeFieldIndex, themeValue } from "@/lib/theme-fields";
import { formFieldVars } from "@/lib/theme-style";

export default async function PanelEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { caps, person } = await requireStaff();
  const companyIds = await scopeCompanyIds(person.id);
  if (!caps.has("dashboards.edit")) throw new Error("You cannot edit panels.");
  await assertExtensionEnabled("dashboards");
  const { id } = await params;
  if (id === "00000000-0000-4000-8000-0000000000a3") redirect("/admin/panels/00000000-0000-4000-8000-0000000000a2");
  const panel = await getPanel(id);
  if (!panel) notFound();
  const [templates, pages, tables, files, theme, assets, notices] = await Promise.all([
    listTemplates(),
    query<Array<{ title: string; slug: string; nid: number }>>("SELECT title, slug, nid FROM pages WHERE status = 'published' ORDER BY title LIMIT 200"),
    companyIds.length
      ? query<Array<{ id: string; name: string }>>(`SELECT id, name FROM data_tables WHERE company_id IN (${companyIds.map(() => "?").join(", ")}) ORDER BY name`, companyIds)
      : Promise.resolve([]),
    Promise.all(companyIds.map((id) => listFiles(id).catch(() => []))).then((groups) => groups.flat()),
    activeTheme(),
    studioAssets(),
    loadStudioNotices(person.id),
  ]);
  const stored = theme ? JSON.parse(theme.settings_json) as Record<string, string> : {};
  const themeFields = themeFieldIndex(theme?.theme_key || DEFAULT_THEME_KEY);
  const themeToken = (fieldId: string, fallback: string) => {
    const field = themeFields.get(fieldId);
    return field ? themeValue(field, stored) : fallback;
  };
  const contentTypes = await query<Array<{ content_type: string }>>("SELECT DISTINCT content_type FROM pages WHERE content_type <> '' ORDER BY content_type");
  return (
    <main className="editor-page">
      <PanelDefaultStudio
        id={panel.id}
        title={panel.title}
        builtin={panel.builtin}
        settings={panel.settings}
        pages={pages.map((page) => ({ id: page.slug ? `/${page.slug.replace(/^\//, "")}` : `/node/${page.nid}`, label: page.title }))}
        templates={templates.map((template) => ({ id: template.id, label: template.title }))}
        tables={tables.map((table) => ({ id: table.id, label: table.name }))}
        files={files.map((file) => ({ id: String(file.id), label: String(file.name) }))}
        contentTypes={contentTypes.map((row) => row.content_type)}
        radius={themeToken("border_radius", "4px")}
        borderColor={themeToken("borders", "#e5e7ea")}
        cardColor={themeToken("card_bg", "#ffffff")}
        libraryFiles={assets.libraryFiles}
        libraryFolders={assets.libraryFolders}
        canDelete={caps.has("pages.draft") || caps.has("pages.publish")}
        swatches={assets.swatches}
        defaultFontSize={assets.defaultFontSize}
        notices={notices}
        fieldStyle={formFieldVars(themeToken)}
      />
    </main>
  );
}
