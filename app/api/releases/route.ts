import { readLocalReleases, readPublishedPointer } from "@/lib/status-files";

export async function GET() {
  const pointer = readPublishedPointer();
  const releases = readLocalReleases().filter((release) => release.published && !(pointer.testing && release.level === "major"));
  return new Response(JSON.stringify({
    publishedVersion: pointer.version,
    tag: pointer.tag,
    commit: pointer.commit,
    releases,
  }), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
