import { systemAliasDestination } from "@/lib/alias-destinations";

export type AliasListRow = {
  id: string;
  path: string;
  destination: string;
  destinationHref: string;
  redirect: string;
  redirectStatus: number;
};

export type AliasPageChoice = { id: string; title: string; address: string; status?: string; kindTitle?: string };

type AliasRecord = {
  id: string;
  path: string;
  page_id: string | null;
  redirect_status: number | string;
  destination_url: string | null;
  title: string | null;
  slug: string | null;
  is_homepage: number | string | null;
  status: string | null;
};

type AliasPage = { id: string; title: string; slug: string; is_homepage: number | string | null; status?: string | null; kind_title?: string | null };

function pageAddress(page: { is_homepage: number | string | null; slug: string | null }) {
  if (Number(page.is_homepage)) return "/";
  return page.slug ? `/${page.slug}` : "";
}

export function aliasRows(aliases: AliasRecord[]): AliasListRow[] {
  return aliases.map((alias) => {
    const external = String(alias.destination_url || "").trim();
    const system = systemAliasDestination(external);
    const address = pageAddress(alias);
    const redirectStatus = Number(alias.redirect_status) === 302 ? 302 : 301;
    return {
      id: alias.id,
      path: alias.path,
      destination: system ? `${system.title} (${system.path})` : external || `${alias.title || "Page"}${address ? ` (${address})` : ""}`,
      destinationHref: system ? system.path : external || (alias.status === "published" ? address : ""),
      redirect: String(redirectStatus),
      redirectStatus,
    };
  });
}

export function aliasPageChoices(pages: AliasPage[], current?: AliasPageChoice): AliasPageChoice[] {
  const choices: AliasPageChoice[] = pages.map((page) => ({
    id: page.id,
    title: page.title,
    address: Number(page.is_homepage) ? "/" : `/${page.slug}`,
    status: page.status ? String(page.status) : "",
    kindTitle: String(page.kind_title || "Page"),
  }));
  if (current && !current.kindTitle) current = { ...current, kindTitle: "Page" };
  if (current && !choices.some((page) => page.id === current.id)) choices.unshift({ ...current, kindTitle: current.kindTitle || "Page" });
  return choices;
}
