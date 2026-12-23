import { headers } from "next/headers";
import { highestRoleRank } from "@/lib/data/ops/access";
import { roleRank } from "@/lib/data/permissions";
import { currentPerson } from "@/lib/session";

function searchTab(pathname: string) {
  if (pathname === "/search") return "view";
  if (pathname === "/admin/extensions/search/results") return "edit";
  return "";
}

export async function SearchTabs() {
  const current = searchTab((await headers()).get("x-pathname") || "");
  if (!current) return null;
  const person = await currentPerson();
  if (!person) return null;
  if ((await highestRoleRank(person.id)) < roleRank("content-manager")) return null;
  return (
    <div className="bar-page">
      <button type="button" className="bar-page-toggle" aria-label="Search menu" aria-expanded="false" aria-controls="search-menu">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="currentColor" d="M6 2h9l5 5v15H6V2zm2 2v2h7V4H8zm0 6h8v2H8v-2zm0 4h8v2H8v-2z" />
        </svg>
      </button>
      <nav className="page-tabs" id="search-menu" aria-label="Search">
        <a aria-current={current === "view" ? "page" : undefined} href="/search">View</a>
        <a aria-current={current === "edit" ? "page" : undefined} href="/admin/extensions/search/results">Edit</a>
      </nav>
    </div>
  );
}
