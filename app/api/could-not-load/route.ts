import { NextResponse } from "next/server";
import { couldNotLoadView } from "@/lib/could-not-load";

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("path") || "/";
  const path = raw.startsWith("/") && !raw.startsWith("//") ? raw.split("?")[0] : "/";
  try {
    return NextResponse.json(await couldNotLoadView(path));
  } catch {
    try {
      return NextResponse.json(await couldNotLoadView("/"));
    } catch {
      return NextResponse.json({ title: "", admin: false, before: "", html: "", after: "" }, { status: 500 });
    }
  }
}
