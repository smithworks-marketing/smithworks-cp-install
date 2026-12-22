import { notFound, redirect } from "next/navigation";
import { SearchResultsStudio } from "@/components/SearchResultsStudio";
import { activeTheme } from "@/lib/data/operations";
import { directoryCards, directoryPages } from "@/lib/directory";
import { developmentScreenOpen } from "@/lib/development-bench";
import { ensureDevelopmentExtension } from "@/lib/development-extension";
import { heldExtensionIds } from "@/lib/development-settings";
import { readStoredSearchPanel } from "@/lib/search-panel";
import { requireStaff } from "@/lib/session";
import { DEFAULT_THEME_KEY, themeFieldIndex, themeValue } from "@/lib/theme-fields";

export default async function DevelopmentSearchResultsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  if (!developmentScreenOpen()) notFound();
  if (!heldExtensionIds().has("search")) notFound();
  const { saved, error } = await searchParams;
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) redirect("/admin");
  const record = await ensureDevelopmentExtension("search");
  const config = record.search || await readStoredSearchPanel();
  const [pages, theme] = await Promise.all([directoryPages(person.id), activeTheme()]);
  const shown = config.kinds === null ? pages : pages.filter((page) => config.kinds?.includes(page.kindKey));
  const stored = theme ? JSON.parse(theme.settings_json) as Record<string, string> : {};
  const themeFields = themeFieldIndex(theme?.theme_key || DEFAULT_THEME_KEY);
  const themeToken = (id: string, fallback: string) => {
    const field = themeFields.get(id);
    return field ? themeValue(field, stored) : fallback;
  };
  const widths = { default: themeToken("default", "1800px"), small: themeToken("small", "968px"), large: themeToken("large", "1440px") };
  return <SearchResultsStudio initial={config.results} pages={directoryCards(shown)} saved={saved === "1"} error={error || ""} widths={widths} scope="development" backHref="/admin/development/extensions/search" />;
}
