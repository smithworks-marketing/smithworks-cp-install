import { HeadingHelp } from "@/components/HeadingHelp";
import { SystemPageEditor } from "@/components/SystemPageEditor";
import { saveCouldNotLoadAction } from "@/app/admin/appearance/actions";
import { getSetting } from "@/lib/data/operations";
import { couldNotLoadPage } from "@/lib/system-pages";
import { requireStaff } from "@/lib/session";
import { notFound } from "next/navigation";

export default async function CouldNotLoadAppearancePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { caps } = await requireStaff();
  if (!caps.has("install.settings")) notFound();
  const canDelete = caps.has("pages.draft") || caps.has("pages.publish");
  const stored = couldNotLoadPage(await getSetting("could_not_load_page"));
  return (
    <main className="editor-page">
      <HeadingHelp title="Page could not load" text="People see this when a screen fails to load. Saving it makes it live. Try again stays on that screen. Button alignment and Button style set that button. Admin screens keep the admin theme. If this page cannot be loaded, the screen says This page could not load." />
      {error ? <p className="error">{error}</p> : null}
      <SystemPageEditor
        stored={stored}
        submitAction={saveCouldNotLoadAction}
        titleHelp="The browser title when a screen fails to load. The heading on the page comes from the content. Try again stays on that screen. Button alignment and Button style set that button."
        canDelete={canDelete}
      />
    </main>
  );
}
