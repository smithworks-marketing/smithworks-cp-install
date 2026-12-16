import { notFound } from "next/navigation";
import { Directory } from "@/components/Directory";
import { PageTemplate } from "@/components/PageTemplate";
import { activeTheme } from "@/lib/data/operations";
import { loadSearchDirectory } from "@/lib/search-panel";
import { authorPagePath } from "@/lib/author-path";
import { blankTemplate } from "@/lib/page-template";
import { displayName, getPersonProfile } from "@/lib/person-profile";
import { DEFAULT_THEME_KEY } from "@/lib/theme-fields";

export default async function AuthorPages({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ q?: string; tag?: string | string[]; type?: string; saved?: string }> }) {
  const { id } = await params;
  const query = await searchParams;
  const profile = await getPersonProfile(id);
  if (!profile) notFound();
  const data = await loadSearchDirectory({ q: query.q, tag: query.tag, type: query.type, saved: query.saved, authorId: profile.id });
  const theme = await activeTheme();
  return (
    <PageTemplate
      content={blankTemplate()}
      html=""
      themeKey={theme?.theme_key || DEFAULT_THEME_KEY}
      returnTo={authorPagePath(profile.id)}
      fileKey="page"
      contentSlot={
        <main>
          <h1>{displayName(profile)}</h1>
          <Directory results={data.config.results} q={data.q} tags={data.tags} authorId={profile.id} typeKey={data.type} saved={data.saved} pages={data.pages} allTags={data.allTags} authors={data.authors} types={data.types} savedPages={data.savedPages} signedIn={Boolean(data.person)} sections={data.sections} />
        </main>
      }
    />
  );
}
