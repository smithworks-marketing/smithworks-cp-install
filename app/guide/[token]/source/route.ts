import { NextResponse } from "next/server";
import { personIdForDocLink } from "@/lib/data/operations";
import { personCanReadDocs } from "@/lib/docs-access";
import { documentationText } from "@/lib/guides";

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const personId = await personIdForDocLink(token);
  if (!personId || !(await personCanReadDocs(personId))) {
    return new NextResponse("Not found\n", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  return new NextResponse(await documentationText(), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
