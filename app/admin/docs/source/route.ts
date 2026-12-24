import { NextResponse } from "next/server";
import { documentationText } from "@/lib/guides";
import { canReadDocs } from "@/lib/docs-access";

export async function GET() {
  if (!(await canReadDocs())) return new NextResponse("Sign in required\n", { status: 401, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  return new NextResponse(await documentationText(), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" },
  });
}
