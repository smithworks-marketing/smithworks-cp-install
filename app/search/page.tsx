import Link from "next/link";
import { Directory } from "@/components/Directory";
import { SystemPage } from "@/components/SystemPage";
import { capabilities, membershipCompanyIds, searchContent, searchStaff } from "@/lib/data/operations";
import { isStaffCapability } from "@/lib/data/permissions";
import { authorPagesOpen } from "@/lib/author-access";
import { canUseSearch } from "@/lib/extension-state";
import { loadSearchDirectory } from "@/lib/search-panel";
import { currentPerson } from "@/lib/session";

async function searchFiles(personId: string, term: string) {
  const caps = await capabilities(personId, null);
  const memberships = await membershipCompanyIds(personId);
  const memberCaps = new Set(caps);
  for (const id of memberships) for (const cap of await capabilities(personId, id)) memberCaps.add(cap);
  if (!memberCaps.has("search.use") && !isStaffCapability(caps)) return [];
  if (isStaffCapability(caps)) return (await searchStaff(term)).files;
  const found = await Promise.all(memberships.map((id) => searchContent(id, term)));
  const files = new Map<string, { id: string; name: string }>();
  for (const result of found) for (const file of result.files) files.set(file.id, file);
  return [...files.values()];
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string; tag?: string | string[]; author?: string; type?: string; saved?: string; top?: string; sort?: string }> }) {
  const query = await searchParams;
  const person = await currentPerson().catch(() => null);
  const search = await canUseSearch(person?.id || null);
  const authorVisit = !search && !person && Boolean(query.author) && await authorPagesOpen(null);
  if (!search && !authorVisit) {
    return (
      <SystemPage templateKey="search">
        <main>
          <h1>Search</h1>
          <p>{person ? "You cannot search this site." : "Sign in to search."}</p>
        </main>
      </SystemPage>
    );
  }
  const data = await loadSearchDirectory(query);
  const files = data.person && data.q.trim() ? await searchFiles(data.person.id, data.q.trim()) : [];
  return (
    <SystemPage templateKey="search">
      <main>
        <Directory edge narrow={data.config.narrow} results={data.config.results} q={data.q} tags={data.tags} authorId={data.authorId} typeKey={data.type} saved={data.saved} top={data.top} sort={data.sort} sortOptions={data.sortOptions} pages={data.pages} allTags={data.allTags} authors={data.authors} types={data.types} savedPages={data.savedPages} ratedPages={data.ratedPages} signedIn={Boolean(data.person)} sections={data.sections} />
        {files.length ? (
          <>
            <h2>Files</h2>
            <ul>{files.map((file) => <li key={file.id}><Link href={`/files/${file.id}`}>{file.name}</Link></li>)}</ul>
          </>
        ) : null}
      </main>
    </SystemPage>
  );
}
