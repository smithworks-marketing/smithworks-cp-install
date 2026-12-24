import { NextResponse } from "next/server";
import { findApiKey, getPage, recordAudit, updatePageDraft } from "@/lib/data/operations";
import { authorScope, pageMatchesAuthor } from "@/lib/author-scope";
import { AUTHORED_PAGE_MESSAGE } from "@/lib/page-author";
import { enabledExtensionIds } from "@/lib/extension-state";
import { allowRate } from "@/lib/rate";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const key = token ? await findApiKey(token) : null;
  if (!key || !key.scopes.split(",").includes("pages.draft")) {
    return NextResponse.json({ code: "unauthorized", message: "A draft key is required." }, { status: 401 });
  }
  if (!(await enabledExtensionIds()).has("management-api")) {
    return NextResponse.json({ code: "not_found", message: "The Management API is off." }, { status: 404 });
  }
  if (!allowRate(key.id)) return NextResponse.json({ code: "rate_limit", message: "The key has reached 60 requests in a minute." }, { status: 429 });
  const body = await request.json().catch(() => ({})) as { title?: string; sections?: unknown; publish?: boolean };
  if (body.publish) return NextResponse.json({ code: "forbidden", message: "A draft key cannot publish." }, { status: 403 });
  if (key.personId) {
    const page = await getPage(id);
    if (!page) return NextResponse.json({ code: "not_found", message: "That page was not found." }, { status: 404 });
    const scope = await authorScope(key.personId);
    if (!pageMatchesAuthor(scope, key.personId, String(page.author_id || ""), String(page.kind_key || "page"))) {
      return NextResponse.json({ code: "forbidden", message: AUTHORED_PAGE_MESSAGE }, { status: 403 });
    }
  }
  const fields: Record<string, string> = {};
  if (body.title) fields.title = body.title;
  if (body.sections) fields.sections_json = JSON.stringify(body.sections);
  await updatePageDraft(id, fields);
  await recordAudit({ action: "api.page.update", targetType: "page", targetId: id, result: "ok", detail: { keyId: key.id } });
  return NextResponse.json({ id, status: "draft" });
}
