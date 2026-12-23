import { notFound } from "next/navigation";
import { DashboardStudio } from "@/components/DashboardStudio";
import { getDashboard } from "@/lib/data/dashboards";
import { listPanels } from "@/lib/data/panels";
import { activeTheme, listCompanies, listFiles, listGroups, scopeCompanyIds } from "@/lib/data/operations";
import { DEFAULT_THEME_KEY, themeFieldIndex, themeValue } from "@/lib/theme-fields";
import { formFieldVars } from "@/lib/theme-style";
import { listModuleDefaults, listTemplates } from "@/lib/data/templates";
import { query } from "@/lib/data/db";
import { assertExtensionEnabled } from "@/lib/extension-state";
import { isContentModule } from "@/lib/page-instances";
import { offeredContentModules } from "@/lib/removal";
import { requireStaff } from "@/lib/session";
import { loadAnalyticsSample, loadStudioNotices } from "@/lib/dashboard-view";
import { studioAssets } from "@/lib/studio-assets";

export default async function DashboardEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { caps, person } = await requireStaff();
  const companyIds = await scopeCompanyIds(person.id);
  if (!caps.has("dashboards.edit")) throw new Error("You cannot edit dashboards.");
  await assertExtensionEnabled("dashboards");
  const { id } = await params;
  const dashboard = await getDashboard(id);
  if (!dashboard) notFound();
  const [templates, groups, pages, tables, files, companies, catalog, moduleDefaults, theme, assets, notices, analytics] = await Promise.all([
    listTemplates(),
    listGroups(),
    query<Array<{ id: string; title: string; slug: string; nid: number }>>("SELECT id, title, slug, nid FROM pages WHERE status = 'published' ORDER BY title LIMIT 200"),
    companyIds.length
      ? query<Array<{ id: string; name: string }>>(`SELECT id, name FROM data_tables WHERE company_id IN (${companyIds.map(() => "?").join(", ")}) ORDER BY name`, companyIds)
      : Promise.resolve([]),
    Promise.all(companyIds.map((id) => listFiles(id).catch(() => []))).then((groups) => groups.flat()),
    listCompanies(),
    listPanels(),
    listModuleDefaults(),
    activeTheme(),
    studioAssets(),
    loadStudioNotices(person.id),
    loadAnalyticsSample(),
  ]);
  const stored = theme ? JSON.parse(theme.settings_json) as Record<string, string> : {};
  const themeFields = themeFieldIndex(theme?.theme_key || DEFAULT_THEME_KEY);
  const themeToken = (id: string, fallback: string) => {
    const field = themeFields.get(id);
    return field ? themeValue(field, stored) : fallback;
  };
  const contentTypes = await query<Array<{ content_type: string }>>("SELECT DISTINCT content_type FROM pages WHERE content_type <> '' ORDER BY content_type");
  const same = JSON.stringify(dashboard.draft) === JSON.stringify(dashboard.published);
  return (
    <main className="editor-page">
      <DashboardStudio
        modules={(await offeredContentModules()).filter((module) => isContentModule(module) && module !== "search" && module !== "headlines" && module !== "five-star")}
        id={dashboard.id}
        title={dashboard.title}
        personalizable={dashboard.personalizable}
        companyId={dashboard.companyId}
        organizations={companies.filter((company) => company.status === "active" && companyIds.includes(company.id)).map((company) => ({ id: company.id, label: company.name }))}
        groups={groups.filter((group) => !group.system_group || group.group_key === "staff" || group.group_key === "authenticated").map((group) => ({ id: group.id, label: group.name }))}
        chosenGroups={dashboard.groups}
        templates={templates.map((template) => ({ id: template.id, label: template.title }))}
        pages={pages.map((page) => ({ id: page.slug ? `/${page.slug.replace(/^\//, "")}` : `/node/${page.nid}`, label: page.title }))}
        tables={tables.map((table) => ({ id: table.id, label: table.name }))}
        files={files.map((file) => ({ id: String(file.id), label: String(file.name) }))}
        contentTypes={contentTypes.map((row) => row.content_type)}
        doc={dashboard.draft}
        live={dashboard.status === "published" && same}
        catalog={catalog.map((panel) => ({ key: panel.key, title: panel.title, type: panel.type, settings: panel.settings }))}
        moduleDefaults={moduleDefaults}
        radius={themeToken("border_radius", "4px")}
        borderColor={themeToken("borders", "#e5e7ea")}
        cardColor={themeToken("card_bg", "#ffffff")}
        containerWidths={{ default: themeToken("default", "1800px"), small: themeToken("small", "968px"), large: themeToken("large", "1440px") }}
        libraryFiles={assets.libraryFiles}
        libraryFolders={assets.libraryFolders}
        canDelete={caps.has("pages.draft") || caps.has("pages.publish")}
        swatches={assets.swatches}
        defaultFontSize={assets.defaultFontSize}
        notices={notices}
        analytics={analytics}
        primary={themeToken("primary", "#005287")}
        success={themeToken("success", "#0072b2")}
        fieldStyle={formFieldVars(themeToken)}
      />
    </main>
  );
}
