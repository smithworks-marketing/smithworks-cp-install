import { AnnouncementEditor } from "@/components/AnnouncementEditor";
import { noticeDate } from "@/lib/announcements";
import { getSetting } from "@/lib/data/operations";
import { query } from "@/lib/data/db";
import { requireStaff } from "@/lib/session";
import { studioAssets } from "@/lib/studio-assets";

export default async function NewAnnouncementPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("pages.publish")) throw new Error("You cannot edit announcements.");
  const { error } = await searchParams;
  const now = new Date();
  const [pages, assets, zone] = await Promise.all([
    query<Array<{ title: string; slug: string; nid: number }>>("SELECT title, slug, nid FROM pages WHERE status = 'published' ORDER BY title LIMIT 200"),
    studioAssets(),
    getSetting("site_timezone"),
  ]);
  return (
    <main className="editor-page">
      <AnnouncementEditor
        id=""
        title=""
        body=""
        detail=""
        buttons={[]}
        surface="public"
        showOnPages
        starts={now.toISOString()}
        ends={new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString()}
        date={noticeDate(now.toISOString(), zone || "")}
        pages={pages.map((page) => ({ id: page.slug ? `/${page.slug.replace(/^\//, "")}` : `/node/${page.nid}`, label: page.title }))}
        files={assets.libraryFiles}
        folders={assets.libraryFolders}
        canDelete={caps.has("pages.draft") || caps.has("pages.publish")}
        swatches={assets.swatches}
        defaultFontSize={assets.defaultFontSize}
        error={error}
      />
    </main>
  );
}
