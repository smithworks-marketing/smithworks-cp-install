import { AnnouncementsIndex } from "@/components/AnnouncementsIndex";
import { HeadingHelp } from "@/components/HeadingHelp";
import { noticeDate } from "@/lib/announcements";
import { getSetting, listAnnouncements } from "@/lib/data/operations";
import { requireStaff } from "@/lib/session";

const SURFACES: Record<string, string> = { public: "Public", customer: "Customer", staff: "Staff" };

export default async function AnnouncementsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("pages.publish")) throw new Error("You cannot edit announcements.");
  const params = await searchParams;
  const [rows, zone] = await Promise.all([listAnnouncements(), getSetting("site_timezone")]);
  return (
    <main>
      <HeadingHelp title="Announcements" text="The list keeps a notice after it ends. The banner uses Starts and Ends." />
      <AnnouncementsIndex
        error={params.error}
        rows={rows.map((row) => ({
          id: row.id,
          title: row.title,
          summary: row.body,
          surface: SURFACES[row.surface] || "Public",
          published: noticeDate(row.created_at, zone || ""),
          publishedSort: row.created_at,
          starts: noticeDate(row.starts_at, zone || ""),
          startsSort: row.starts_at,
          ends: noticeDate(row.ends_at, zone || ""),
          endsSort: row.ends_at,
        }))}
      />
    </main>
  );
}
