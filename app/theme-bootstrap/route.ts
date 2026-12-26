import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";

export function GET() {
  const css = fs.readFileSync(path.join(process.cwd(), "core", "bootstrap-public.css"), "utf8");
  return new NextResponse(css, {
    headers: {
      "Content-Type": "text/css; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
