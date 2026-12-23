import fs from "node:fs";
import { ensurePublishedCorePackage } from "@/lib/core-package";

export const dynamic = "force-dynamic";

const VERSION = /^\d+\.\d+\.\d+$/;

export async function GET(request: Request) {
  const version = new URL(request.url).searchParams.get("version") || "";
  const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };
  if (!VERSION.test(version)) return new Response("That core version is not available.", { status: 400, headers });
  try {
    const file = await ensurePublishedCorePackage(version);
    const bytes = fs.readFileSync(file);
    return new Response(bytes, {
      headers: {
        ...headers,
        "Content-Type": "application/gzip",
        "Content-Disposition": `attachment; filename="core-${version}.tar.gz"`,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "That published core has no download package.";
    const status = message.includes("not published") || message.includes("not available") ? 404 : message.includes("does not offer") ? 404 : 404;
    return new Response(message, { status, headers });
  }
}
