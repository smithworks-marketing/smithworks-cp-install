const FRAME_SRC = /<iframe\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi;

function youtubeId(url: URL) {
  const host = url.hostname.replace(/^www\./, "").toLowerCase();
  if (host === "youtu.be") return url.pathname.split("/").filter(Boolean)[0] || "";
  if (host !== "youtube.com" && host !== "youtube-nocookie.com" && host !== "m.youtube.com") return "";
  return url.searchParams.get("v") || url.pathname.split("/").filter(Boolean).pop() || "";
}

function vimeoId(url: URL) {
  const host = url.hostname.replace(/^www\./, "").toLowerCase();
  if (host !== "vimeo.com" && host !== "player.vimeo.com") return "";
  return url.pathname.split("/").filter(Boolean).pop() || "";
}

function safeEmbed(value: string) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return "";
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return "";
  const youtube = youtubeId(url);
  if (/^[\w-]{6,}$/.test(youtube) && youtube !== "watch") return `https://www.youtube-nocookie.com/embed/${youtube}`;
  const vimeo = vimeoId(url);
  if (/^\d+$/.test(vimeo)) return `https://player.vimeo.com/video/${vimeo}`;
  return "";
}

export function mediaEmbedSrc(value: string) {
  const raw = value.trim().slice(0, 4000);
  if (!raw) return "";
  const frames = [...raw.matchAll(FRAME_SRC)].map((match) => match[1]);
  for (const candidate of frames.length ? frames : [raw]) {
    const safe = safeEmbed(candidate);
    if (safe) return safe;
  }
  return "";
}
