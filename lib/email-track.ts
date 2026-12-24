export function withEmailTracking(html: string, token: string, origin: string) {
  const base = origin.replace(/\/$/, "");
  if (!base || !token) return html;
  const tracked = html.replace(/href="(https?:\/\/[^"]+)"/gi, (match, url: string) => {
    if (url.startsWith(`${base}/t/`)) return match;
    return `href="${base}/t/c/${token}?u=${encodeURIComponent(url)}"`;
  });
  const pixel = `<img src="${base}/t/o/${token}" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0;">`;
  if (tracked.includes("</body>")) return tracked.replace("</body>", `${pixel}</body>`);
  return `${tracked}${pixel}`;
}

export function trackedClickTargets(html: string) {
  const urls: string[] = [];
  for (const match of html.matchAll(/href="(https?:\/\/[^"]+)"/gi)) {
    const url = trackedClickUrl(match[1] || "");
    if (url && !urls.includes(url)) urls.push(url);
  }
  return urls;
}

export function trackedClickUrl(value: string) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return "";
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return "";
  return url.toString();
}
