import fs from "node:fs";
import { NextResponse } from "next/server";
import { getFile, getFileByName } from "@/lib/data/operations";
import { canReadFile, fileCacheControl } from "@/lib/file-access";
import { storedFile } from "@/lib/files-storage";
import { SOCIAL_HEIGHT, SOCIAL_WIDTH } from "@/lib/social-image";
import { currentPerson } from "@/lib/session";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const key = decodeURIComponent(id);
  const file = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key) ? await getFile(key) : await getFileByName(key);
  if (!file) return new NextResponse("Not found", { status: 404 });
  const person = await currentPerson();
  if (!(await canReadFile(file, person))) {
    if (String(file.visibility) !== "public" && (!person || person.status !== "active")) return new NextResponse("Sign in required", { status: 401 });
    return new NextResponse("Not found", { status: 404 });
  }
  const full = storedFile(String(file.storage_key));
  if (!fs.existsSync(full)) return new NextResponse("Not found", { status: 404 });
  const address = new URL(request.url);
  const image = String(file.mime).startsWith("image/");
  const social = address.searchParams.get("social") === "1";
  const privateFile = String(file.visibility) !== "public";
  if (image && social && String(file.mime) !== "image/svg+xml") {
    try {
      const cached = `${full}.social.webp`;
      const sourceTime = fs.statSync(full).mtimeMs;
      if (!fs.existsSync(cached) || fs.statSync(cached).mtimeMs < sourceTime) {
        const sharp = (await import("sharp")).default;
        await sharp(full).rotate().resize({ width: SOCIAL_WIDTH, height: SOCIAL_HEIGHT, fit: "cover", position: "centre" }).webp({ quality: 80 }).toFile(cached);
      }
      return new NextResponse(fs.readFileSync(cached), {
        headers: {
          "Content-Type": "image/webp",
          "Cache-Control": privateFile ? "private, no-store" : "public, max-age=86400",
        },
      });
    } catch {
      // The original file still displays when the social copy cannot be made.
    }
  }
  const width = Number(address.searchParams.get("w") || "");
  if (image && (width === 160 || width === 800 || width === 1600)) {
    try {
      const cached = `${full}.w${width}.webp`;
      const sourceTime = fs.statSync(full).mtimeMs;
      if (!fs.existsSync(cached) || fs.statSync(cached).mtimeMs < sourceTime) {
        const sharp = (await import("sharp")).default;
        await sharp(full).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 75 }).toFile(cached);
      }
      return new NextResponse(fs.readFileSync(cached), {
        headers: {
          "Content-Type": "image/webp",
          "Content-Disposition": `inline; filename="${String(file.name).replace(/"/g, "")}"`,
          "Cache-Control": privateFile ? "private, no-store" : "public, max-age=86400",
        },
      });
    } catch {
      // The original file still displays when a smaller copy cannot be made.
    }
  }
  const bytes = fs.readFileSync(full);
  const svg = String(file.mime) === "image/svg+xml";
  const font = String(file.mime) === "font/woff2" || String(file.name).toLowerCase().endsWith(".woff2");
  const video = String(file.mime).startsWith("video/");
  const show = image || font || video;
  return new NextResponse(bytes, {
    headers: {
      "Content-Type": font ? "font/woff2" : String(file.mime),
      "Content-Disposition": `${show ? "inline" : "attachment"}; filename="${String(file.name).replace(/"/g, "")}"`,
      "Cache-Control": fileCacheControl(file.visibility, show),
      ...(svg ? { "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox", "X-Content-Type-Options": "nosniff" } : {}),
    },
  });
}
