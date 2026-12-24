import Link from "next/link";
import { activeAnnouncements } from "@/lib/data/operations";

export async function SiteNotices() {
  const notices = await activeAnnouncements().catch(() => []);
  if (!notices.length) return null;
  return (
    <aside className="alert alert-secondary">
      {notices.map((notice) => (
        <p key={notice.id} className="mb-1"><strong>{notice.title}</strong> {notice.body} {notice.link_path ? <Link href={notice.link_path}>{notice.link_path}</Link> : null}</p>
      ))}
    </aside>
  );
}
