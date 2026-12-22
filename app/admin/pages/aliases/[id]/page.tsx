import { notFound } from "next/navigation";
import { HeadingHelp } from "@/components/HeadingHelp";
import { PagesAdminTabs } from "@/components/PagesAdminTabs";
import { AliasForm } from "@/components/AliasForm";
import { aliasPageChoices } from "@/lib/alias-list";
import { getManagedAlias, listAliasPages } from "@/lib/data/operations";
import { aliasAdminFormAction } from "../../../actions";

export default async function EditAliasPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const [alias, pages] = await Promise.all([getManagedAlias(id), listAliasPages()]);
  if (!alias) notFound();
  const address = Number(alias.is_homepage) ? "/" : alias.slug ? `/${alias.slug}` : "";
  return (
    <main>
      <HeadingHelp title="Pages" text="An alias sends its path to a page or an off-site URL. 301 is permanent. 302 is temporary." />
      <PagesAdminTabs current="aliases" />
      {error ? <p className="error">{error}</p> : null}
      <AliasForm
        action={aliasAdminFormAction}
        pages={aliasPageChoices(pages, alias.page_id ? { id: alias.page_id, title: alias.title || "Page", address } : undefined)}
        alias={{
          id: alias.id,
          path: alias.path,
          pageId: alias.page_id || "",
          destinationUrl: String(alias.destination_url || ""),
          redirectStatus: Number(alias.redirect_status) === 302 ? 302 : 301,
        }}
      />
    </main>
  );
}
