import { createElement, type ReactNode } from "react";
import { parseHead } from "@/lib/head-markup";
import { elementAttributes } from "@/lib/theme-files";

function decode(value: string) {
  return value.replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

function reactAttributes(source: string) {
  const attributes = elementAttributes(source);
  if (attributes.charset) {
    attributes.charSet = attributes.charset;
    delete attributes.charset;
  }
  if (/\basync\b/.test(source)) attributes.async = "true";
  if (/\bdefer\b/.test(source)) attributes.defer = "true";
  return attributes;
}

export function HeadMarkup({ html, nonce = "" }: { html: string; nonce?: string }) {
  const nodes: ReactNode[] = [];
  parseHead(html).forEach((node, key) => {
    if (node.kind === "title") nodes.push(createElement("title", { key }, decode(node.text)));
    else if (node.kind === "style") nodes.push(createElement("style", { key, nonce: nonce || undefined, "data-sw-public": "1", dangerouslySetInnerHTML: { __html: node.text } }));
    else if (node.kind === "script") {
      const attributes = reactAttributes(node.attributes);
      if (nonce && !attributes.nonce) attributes.nonce = nonce;
      nodes.push(createElement("script", node.text ? { key, ...attributes, dangerouslySetInnerHTML: { __html: node.text } } : { key, ...attributes }));
    } else nodes.push(createElement(node.name, { key, ...reactAttributes(node.attributes) }));
  });
  return nodes;
}
