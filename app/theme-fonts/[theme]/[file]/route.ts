import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";

export async function GET(_request: Request, context: { params: Promise<{ theme: string; file: string }> }) {
  const { theme, file } = await context.params;
  const name = decodeURIComponent(file);
  if (!/^[a-z0-9-]+$/.test(theme) || !/^[A-Za-z0-9][A-Za-z0-9 ._-]*\.woff2$/.test(name)) {
    return new NextResponse("Not found", { status: 404 });
  }
  const full = path.join(process.cwd(), "themes", theme, "fonts", name);
  if (!fs.existsSync(full)) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(fs.readFileSync(full), {
    headers: {
      "Content-Type": "font/woff2",
      "Content-Disposition": `inline; filename="${name.replace(/"/g, "")}"`,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
