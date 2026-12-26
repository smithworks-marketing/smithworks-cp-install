import { headers } from "next/headers";
import { SearchPlace } from "@/components/SearchPlace";
import { canUseSearch } from "@/lib/extension-state";
import { loadSearchDirectory } from "@/lib/search-panel";
import { resolveSearchNarrow } from "@/lib/search-sections";
import { currentPerson } from "@/lib/session";

export async function SearchModuleView({ settings }: { settings?: Record<string, unknown> }) {
  const person = await currentPerson().catch(() => null);
  if (!(await canUseSearch(person?.id || null))) return null;
  const params = new URLSearchParams((await headers()).get("x-search") || "");
  const data = await loadSearchDirectory({
    q: params.get("q") || "",
    tag: params.getAll("tag"),
    author: params.get("author") || "",
    type: params.get("type") || "",
    saved: params.get("saved") || "",
    top: params.get("top") || "",
    sort: params.get("sort") || "",
    record: false,
  });
  return (
    <>
      <SearchPlace
        sections={data.sections}
        q={data.q}
        tags={data.tags}
        authorId={data.authorId}
        typeKey={data.type}
        saved={data.saved}
        top={data.top}
        sort={data.sort}
        sortOptions={data.sortOptions}
        allTags={data.allTags}
        authors={data.authors}
        types={data.types}
        savedPages={data.savedPages}
        ratedPages={data.ratedPages}
        signedIn={Boolean(data.person)}
        narrow={resolveSearchNarrow(data.config.narrow, settings?.narrow)}
      />
    </>
  );
}
