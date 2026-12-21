export type HeadNode =
  | { kind: "title"; text: string }
  | { kind: "style"; text: string }
  | { kind: "script"; attributes: string; text: string }
  | { kind: "tag"; name: string; attributes: string };

const HEAD_TAGS = /<title\b[^>]*>([\s\S]*?)<\/title>|<style\b[^>]*>([\s\S]*?)<\/style>|<script\b([^>]*)>([\s\S]*?)<\/script\s*>|<script\b([^>]*?)\/>|<(meta|link|base)\b([^>]*?)\/?>/gi;

export function parseHead(html: string): HeadNode[] {
  const nodes: HeadNode[] = [];
  const pattern = new RegExp(HEAD_TAGS.source, "gi");
  let match = pattern.exec(html);
  while (match) {
    if (match[1] != null) nodes.push({ kind: "title", text: match[1] });
    else if (match[2] != null) nodes.push({ kind: "style", text: match[2] });
    else if (match[3] != null) nodes.push({ kind: "script", attributes: match[3], text: match[4] || "" });
    else if (match[5] != null) nodes.push({ kind: "script", attributes: match[5], text: "" });
    else if (match[6]) nodes.push({ kind: "tag", name: match[6].toLowerCase(), attributes: match[7] || "" });
    match = pattern.exec(html);
  }
  return nodes;
}
