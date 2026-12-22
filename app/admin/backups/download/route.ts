import fs from "node:fs";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { prepareBackupDownload } from "@/lib/site-backup";
import { requireStaff } from "@/lib/session";

export async function POST(request: Request) {
  const { caps } = await requireStaff();
  if (!caps.has("install.settings")) return new NextResponse("You cannot download backups.", { status: 403 });
  const form = await request.formData();
  const id = String(form.get("id") || "");
  const part = String(form.get("part") || "");
  if (part !== "database" && part !== "code" && part !== "files" && part !== "all") {
    return new NextResponse("That download is not available.", { status: 400 });
  }
  try {
    const download = await prepareBackupDownload(id, part);
    const stream = fs.createReadStream(download.path);
    if (download.remove) stream.on("close", () => fs.rmSync(download.path, { force: true }));
    return new NextResponse(Readable.toWeb(stream) as ReadableStream, {
      headers: {
        "Content-Type": download.type,
        "Content-Disposition": `attachment; filename="${download.filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "That backup could not be downloaded.";
    return new NextResponse(message, { status: 400 });
  }
}
