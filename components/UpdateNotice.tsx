import { dismissUpdatesAction } from "@/app/admin/status/actions";
import { loadStatus } from "@/lib/status-store";
import { requireStaff } from "@/lib/session";
import { statusFeaturesReady } from "@/lib/status-sort";

export async function UpdateNotice() {
  try {
    const { caps } = await requireStaff();
    if (!caps.has("install.settings")) return null;
    const status = await loadStatus();
    if (!status.noticeText) return null;
    const lined = statusFeaturesReady(status.rows.find((row) => row.kind === "core")?.installed || "");
    if (!lined) {
      return (
        <form action={dismissUpdatesAction} className="panel status-notice">
          <p>{status.noticeText}</p>
          <p className="actions"><a href="/admin/status">Review</a> <button type="submit" className="secondary">Dismiss for 24 hours</button></p>
        </form>
      );
    }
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
