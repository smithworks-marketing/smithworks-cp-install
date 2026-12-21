import { NextResponse } from "next/server";
import { createPage, findApiKey, recordAudit } from "@/lib/data/operations";
import { enabledExtensionIds } from "@/lib/extension-state";
import { allowRate } from "@/lib/rate";

export async function POST(request: Request) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const key = token ? await findApiKey(token) : null;
  if (!key || !key.scopes.split(",").includes("pages.draft")) {
    return NextResponse.json({ code: "unauthorized", message: "A draft key is required." }, { status: 401 });
  }
  if (!(await enabledExtensionIds()).has("management-api")) {
    return NextResponse.json({ code: "not_found", message: "The Management API is off." }, { status: 404 });
  }
  if (!allowRate(key.id)) {
    return NextResponse.json({ code: "rate_limit", message: "The key has reached 60 requests in a minute." }, { status: 429 });
  }
  const body = await request.json().catch(() => ({})) as { title?: string; slug?: string };
  if (!body.title?.trim()) {
    return NextResponse.json({ code: "invalid", message: "Title is required." }, { status: 400 });
  }
  const id = await createPage({
    contentType: "public",
    title: body.title,
    slug: body.slug || "",
    authorName: "API",
  });
  await recordAudit({ action: "api.page.create", targetType: "page", targetId: id, result: "ok", detail: { keyId: key.id } });
  return NextResponse.json({ id, status: "draft" }, { status: 201 });
}
