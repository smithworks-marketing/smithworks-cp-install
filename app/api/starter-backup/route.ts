import fs from "node:fs";
import { listSiteBackups, prepareBackupDownload } from "@/lib/site-backup";
import { newestStarterBackup, siteHost } from "@/lib/starter-source";
import { siteHasStaff } from "@/lib/setup";
import { setupBackupTokenMatches } from "@/lib/setup-backup-token";

export const dynamic = "force-dynamic";

const closed = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };

export async function GET(request: Request) {
  if (await siteHasStaff()) return new Response("Not found", { status: 404, headers: closed });
  const token = new URL(request.url).searchParams.get("token") || "";
  if (!setupBackupTokenMatches(token)) return new Response("Not found", { status: 404, headers: closed });
  const chosen = newestStarterBackup(await listSiteBackups(), siteHost());
  if (!chosen) return new Response("The starting site has no saved backup.", { status: 404, headers: closed });
  if (new URL(request.url).searchParams.get("meta") === "1") {
    return Response.json({ createdAt: chosen.createdAt, host: chosen.host || "" }, { headers: closed });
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
