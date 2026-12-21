const BLOCK = new Set(["address", "article", "blockquote", "div", "figcaption", "figure", "footer", "h1", "h2", "h3", "h4", "h5", "h6", "header", "li", "ol", "p", "pre", "section", "table", "tbody", "td", "tfoot", "th", "thead", "tr", "ul", "iframe"]);
const VOID = new Set(["br", "hr", "img", "wbr"]);

export function formatHtml(html: string) {
  const tokens = html.trim().split(/(<[^>]+>)/).filter((part) => part.length > 0);
  let indent = 0;
  let out = "";
  function breakLine() {
    out = out.replace(/[ \t]+$/g, "");
    if (out && !out.endsWith("\n")) out += "\n";
    out += "  ".repeat(indent);
  }
  for (const token of tokens) {
    if (!token.startsWith("<")) {
      out += token;
      continue;
    }
    const name = (token.match(/^<\/?\s*([a-zA-Z0-9]+)/)?.[1] || "").toLowerCase();
    const closing = token.startsWith("</");
    const self = token.endsWith("/>") || VOID.has(name);
    if (!BLOCK.has(name) && !VOID.has(name)) {
      out += token;
      continue;
    }
    if (closing) indent = Math.max(0, indent - 1);
    breakLine();
    out += token;
    if (!closing && !self && BLOCK.has(name)) indent += 1;
  }
  return out.trim();
}
