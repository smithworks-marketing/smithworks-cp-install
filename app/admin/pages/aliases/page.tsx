import { HeadingHelp } from "@/components/HeadingHelp";
import { PagesAdminTabs } from "@/components/PagesAdminTabs";
import { AliasForm } from "@/components/AliasForm";
import { AliasesIndex } from "@/components/AliasesIndex";
import { aliasPageChoices, aliasRows } from "@/lib/alias-list";
import { listAliasPages, listManagedAliases } from "@/lib/data/operations";
import { aliasAdminFormAction } from "../../actions";

export default async function AliasesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const [aliases, pages] = await Promise.all([listManagedAliases(), listAliasPages()]);
  return (
    <main>
      <HeadingHelp title="Pages" text="An alias sends its path to a page, a system page, or an off-site URL. Path can be /. 301 is permanent. 302 is temporary." />
      <PagesAdminTabs current="aliases" />
      {error ? <p className="error">{error}</p> : null}
      <AliasForm action={aliasAdminFormAction} pages={aliasPageChoices(pages)} />
      <AliasesIndex aliases={aliasRows(aliases)} />
    </main>
  );
}
