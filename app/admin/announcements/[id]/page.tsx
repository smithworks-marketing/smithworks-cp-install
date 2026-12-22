import { notFound } from "next/navigation";
import { AnnouncementEditor } from "@/components/AnnouncementEditor";
import { noticeButtons, noticeDate } from "@/lib/announcements";
import { getAnnouncement, getSetting } from "@/lib/data/operations";
import { query } from "@/lib/data/db";
import { requireStaff } from "@/lib/session";
import { studioAssets } from "@/lib/studio-assets";

export default async function AnnouncementEditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("pages.publish")) throw new Error("You cannot edit announcements.");
  const { id } = await params;
  const { error } = await searchParams;
  const row = await getAnnouncement(id);
  if (!row) notFound();
  const [pages, assets, zone] = await Promise.all([
    query<Array<{ title: string; slug: string; nid: number }>>("SELECT title, slug, nid FROM pages WHERE status = 'published' ORDER BY title LIMIT 200"),
    studioAssets(),
    getSetting("site_timezone"),
  ]);
  return (
    <main className="editor-page">
      <AnnouncementEditor
        id={row.id}
        title={row.title}
        body={row.body}
        detail={row.detail_html || ""}
        buttons={noticeButtons(row.buttons_json, row.link_path)}
        surface={row.surface || "public"}
        showOnPages={Number(row.show_on_pages) !== 0}
        starts={row.starts_at}
        ends={row.ends_at}
        date={noticeDate(row.created_at, zone || "")}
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
