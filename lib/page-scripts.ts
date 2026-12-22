export type SlotMode = "inherit" | "add" | "replace" | "disable";
export type PageScriptMode = "type" | "add" | "none";

export function slotMode(value: string): SlotMode {
  return value === "add" || value === "replace" || value === "disable" ? value : "inherit";
}

export function pageScriptMode(value: string): PageScriptMode {
  return value === "add" || value === "none" ? value : "type";
}

export function clipScript(value: string) {
  const text = value.replace(/\r\n/g, "\n").trim();
  if (text.length > 50000) throw new Error("Script code must be 50,000 characters or fewer.");
  return text;
}

function slot(enabled: boolean, site: string, mode: SlotMode, code: string) {
  if (mode === "disable") return "";
  if (mode === "replace") return code.trim();
  const main = enabled ? site.trim() : "";
  if (mode === "add") return join(main, code);
  return main;
}

function join(left: string, right: string) {
  return [left.trim(), right.trim()].filter(Boolean).join("\n");
}

export function resolvePrinted(input: {
  enabled: boolean;
  siteHeader: string;
  siteFooter: string;
  typeHeaderMode: SlotMode;
  typeHeaderCode: string;
  typeFooterMode: SlotMode;
  typeFooterCode: string;
  pageMode: PageScriptMode;
  pageHeader: string;
  pageFooter: string;
}) {
  const header = slot(input.enabled, input.siteHeader, input.typeHeaderMode, input.typeHeaderCode);
  const footer = slot(input.enabled, input.siteFooter, input.typeFooterMode, input.typeFooterCode);
  if (input.pageMode === "none") return { header: input.pageHeader.trim(), footer: input.pageFooter.trim() };
  if (input.pageMode === "add") return { header: join(header, input.pageHeader), footer: join(footer, input.pageFooter) };
  return { header, footer };
}
