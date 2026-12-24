import { notFound } from "next/navigation";
import { SearchResultsStudio } from "@/components/SearchResultsStudio";
import { activeTheme } from "@/lib/data/operations";
import { directoryCards, directoryPages } from "@/lib/directory";
import { assertExtensionSet, installedExtensionIds } from "@/lib/extension-state";
import { readSearchPanel } from "@/lib/search-panel";
import { requireStaff } from "@/lib/session";
import { DEFAULT_THEME_KEY, themeFieldIndex, themeValue } from "@/lib/theme-fields";

export default async function SearchResultsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { saved, error } = await searchParams;
  const { person } = await requireStaff();
  const installed = await installedExtensionIds();
  if (!installed.has("search")) notFound();
  try {
    await assertExtensionSet(person.id, "search", "configure");
  } catch {
    return <p>You cannot change Search.</p>;
  }
  const [config, pages, theme] = await Promise.all([readSearchPanel(), directoryPages(person.id), activeTheme()]);
  const shown = config.kinds === null ? pages : pages.filter((page) => config.kinds?.includes(page.kindKey));
  const stored = theme ? JSON.parse(theme.settings_json) as Record<string, string> : {};
  const themeFields = themeFieldIndex(theme?.theme_key || DEFAULT_THEME_KEY);
  const themeToken = (id: string, fallback: string) => {
    const field = themeFields.get(id);
    return field ? themeValue(field, stored) : fallback;
  };
  const widths = { default: themeToken("default", "1800px"), small: themeToken("small", "968px"), large: themeToken("large", "1440px") };
  return <SearchResultsStudio initial={config.results} pages={directoryCards(shown)} saved={saved === "1"} error={error || ""} widths={widths} />;
}
