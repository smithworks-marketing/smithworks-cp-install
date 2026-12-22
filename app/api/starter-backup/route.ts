import fs from "node:fs";
import { listSiteBackups, prepareBackupDownload } from "@/lib/site-backup";
import { newestStarterBackup, siteHost } from "@/lib/starter-source";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const chosen = newestStarterBackup(await listSiteBackups(), siteHost());
  const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };
  if (!chosen) return new Response("The starting site has no saved backup.", { status: 404, headers });
  if (new URL(request.url).searchParams.get("meta") === "1") {
    return Response.json({ createdAt: chosen.createdAt, host: chosen.host || "" }, { headers });
  }
  const file = await prepareBackupDownload(chosen.id, "all");
  const bytes = fs.readFileSync(file.path);
  if (file.remove) fs.rmSync(file.path, { force: true });
  return new Response(bytes, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${file.filename}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
