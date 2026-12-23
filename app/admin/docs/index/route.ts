import { NextResponse } from "next/server";
import { documentationManual } from "@/lib/guides";
import { canReadDocs } from "@/lib/docs-access";

export async function GET() {
  if (!(await canReadDocs())) return NextResponse.json({ code: "unauthorized", message: "Sign in required." }, { status: 401 });
  const manual = await documentationManual();
  return NextResponse.json({
    title: manual.title,
    text: "/admin/docs/source",
    sections: manual.sections.map((section) => ({ id: section.id, title: section.title, href: `/admin/docs/section/${section.id}` })),
  });
}
