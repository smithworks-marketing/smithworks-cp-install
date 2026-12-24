import { redirect } from "next/navigation";
import { authorScope, pageMatchesAuthor } from "@/lib/author-scope";
import { personInSystemGroup } from "@/lib/data/ops/access";
import { getPage } from "@/lib/data/ops/pages";

export { authorPagePath } from "@/lib/author-path";

export const AUTHORED_PAGE_MESSAGE = "You can edit the pages where you are the author.";
export const AUTHOR_TYPE_MESSAGE = "You can edit your own pages of the types you were given.";
export const HOMEPAGE_STAFF_MESSAGE = "Staff change the homepage.";
export const AUTHOR_HANDED_MESSAGE = "This page now belongs to the new author.";

export function mayEditAuthoredPage(anyPage: boolean, personId: string, authorId: string) {
  if (anyPage) return true;
  const author = authorId.trim();
  return Boolean(author) && author === personId;
}

export async function managesAllPages(personId: string) {
  return (await authorScope(personId)).open;
}

export async function pageEditGate(personId: string, pageId: string) {
  const [staffGroup, scope, page] = await Promise.all([
    personInSystemGroup(personId, "staff"),
    authorScope(personId),
    getPage(pageId),
  ]);
  const allowed = Boolean(page) && pageMatchesAuthor(scope, personId, String(page?.author_id || ""), String(page?.kind_key || "page"));
  return { staffGroup, openContent: scope.open, scope, page, allowed };
}

export async function redirectUnlessAuthoredPage(personId: string, pageId: string, back = "/admin/pages") {
  const gate = await pageEditGate(personId, pageId);
  if (gate.page && !gate.allowed) {
    const owned = mayEditAuthoredPage(false, personId, String(gate.page.author_id || ""));
    redirect(`${back}?error=${encodeURIComponent(owned ? AUTHOR_TYPE_MESSAGE : AUTHORED_PAGE_MESSAGE)}`);
  }
  return gate;
}
