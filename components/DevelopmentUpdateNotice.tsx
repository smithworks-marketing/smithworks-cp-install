import { dismissUpdatesAction } from "@/app/admin/status/actions";
import { loadStatus } from "@/lib/status-store";
import { requireStaff } from "@/lib/session";

export async function DevelopmentUpdateNotice() {
  try {
    const { caps } = await requireStaff();
    if (!caps.has("install.settings")) return null;
    const status = await loadStatus();
    if (!status.noticeText) return null;
    return (
      <form action={dismissUpdatesAction} className="panel status-notice status-notice-line">
        <p>{status.noticeText}</p>
        <a className="button" href="/admin/status">Review</a>
        <button type="submit" className="secondary">Dismiss for 24 hours</button>
      </form>
    );
  } catch {
    return null;
  }
}
