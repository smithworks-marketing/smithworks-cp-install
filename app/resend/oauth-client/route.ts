import { resendClientDocument, resendSiteBase } from "@/lib/resend-oauth";

export const dynamic = "force-dynamic";

export function GET() {
  let document: ReturnType<typeof resendClientDocument>;
  try {
    document = resendClientDocument(resendSiteBase());
  } catch (error) {
    const message = error instanceof Error ? error.message : "Resend is not ready.";
    return Response.json({ error: message }, { status: 404 });
  }
  return Response.json(document, {
    headers: { "cache-control": "public, max-age=300" },
  });
}
