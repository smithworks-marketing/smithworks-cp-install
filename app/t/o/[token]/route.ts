import { recordEmailOpen } from "@/lib/data/crm";

const PIXEL = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  await recordEmailOpen(token).catch(() => undefined);
  return new Response(PIXEL, {
    headers: { "content-type": "image/gif", "cache-control": "no-store" },
  });
}
