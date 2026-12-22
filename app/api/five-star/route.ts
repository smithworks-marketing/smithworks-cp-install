import { NextResponse } from "next/server";
import { fiveStarPage, saveFiveStarRating } from "@/lib/five-star";
import { OperationError } from "@/lib/data/operations";
import { submitAccountRequest } from "@/lib/login-access";

export async function GET(request: Request) {
  const pageId = new URL(request.url).searchParams.get("pageId") || "";
  return NextResponse.json(await fiveStarPage(pageId));
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({})) as { pageId?: unknown; stars?: unknown; comment?: unknown; request?: unknown; name?: unknown; email?: unknown; note?: unknown };
  try {
    if (body.request === true) {
      await submitAccountRequest({ name: String(body.name || ""), email: String(body.email || ""), note: String(body.note || "") });
      return NextResponse.json({ ok: true, waiting: true });
    }
    const page = await saveFiveStarRating({
      pageId: String(body.pageId || ""),
      stars: Number(body.stars),
      comment: String(body.comment || ""),
    });
    return NextResponse.json(page);
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "That rating was not saved.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
