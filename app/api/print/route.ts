import { recordActivity } from "@/lib/activity-report";
import { query } from "@/lib/data/db";
import { enabledExtensionIds } from "@/lib/extension-state";
import { currentPerson } from "@/lib/session";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { pageId?: unknown } | null;
  const pageId = String(body?.pageId || "");
  if (!/^[0-9a-f-]{36}$/i.test(pageId)) return Response.json({ ok: false }, { status: 404 });
  const rows = await query<Array<{ id: string }>>("SELECT id FROM pages WHERE id = ? AND status = 'published'", [pageId]);
  if (!rows[0]) return Response.json({ ok: false }, { status: 404 });
  if ((await enabledExtensionIds()).has("activity")) {
    const person = await currentPerson();
    await recordActivity({ kind: "print", personId: person?.id, pageId });
  }
  return Response.json({ ok: true });
}
