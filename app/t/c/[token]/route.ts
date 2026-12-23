import { publicOrigin } from "@/app/announce/shared";
import { recordEmailClick } from "@/lib/data/crm";
import { query } from "@/lib/data/db";
import { trackedClickUrl } from "@/lib/email-track";

function stayOnSite(request: Request) {
  return Response.redirect(`${publicOrigin(request)}/`, 302);
}

export async function GET(request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const url = trackedClickUrl(new URL(request.url).searchParams.get("u") || "");
  if (!token || !url) return stayOnSite(request);
  const sends = await query<Array<{ token: string }>>("SELECT token FROM email_sends WHERE token = ? LIMIT 1", [token]);
  const activity = sends[0] ? sends : await query<Array<{ token: string }>>(
    "SELECT token FROM contact_activity WHERE token = ? AND kind = 'sent' LIMIT 1",
    [token],
  );
  if (!activity[0]) return stayOnSite(request);
  const stored = await query<Array<{ url: string }>>(
    "SELECT url FROM email_click_targets WHERE token = ? AND url = ? LIMIT 1",
    [token, url],
  );
  if (!stored[0]) return stayOnSite(request);
  await recordEmailClick(token, url).catch(() => undefined);
  return Response.redirect(url, 302);
}
