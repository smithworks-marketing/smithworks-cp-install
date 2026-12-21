import { recordEmailClick } from "@/lib/data/crm";
import { trackedClickUrl } from "@/lib/email-track";

export async function GET(request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const url = trackedClickUrl(new URL(request.url).searchParams.get("u") || "");
  if (url) await recordEmailClick(token, url).catch(() => undefined);
  return Response.redirect(url || "/", 302);
}
