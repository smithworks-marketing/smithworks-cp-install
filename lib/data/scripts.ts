import { getPage, getSetting, homepage, publicPageBySlug, recordAudit, setSetting } from "@/lib/data/operations";
import { query } from "@/lib/data/db";
import { gatePrintedScripts } from "@/lib/data/privacy";
import { clipScript, pageScriptMode, resolvePrinted, slotMode, type PageScriptMode, type SlotMode } from "@/lib/page-scripts";

export type KindScripts = {
  key: string;
  title: string;
  headerMode: SlotMode;
  headerCode: string;
  footerMode: SlotMode;
  footerCode: string;
};

export async function listKindScripts() {
  const rows = await query<Array<Record<string, string | null>>>(
    "SELECT kind_key, title, header_mode, header_code, footer_mode, footer_code FROM content_kinds ORDER BY kind_key = 'page' DESC, title",
  );
  return rows.map((row) => ({
    key: String(row.kind_key),
    title: String(row.title),
    headerMode: slotMode(String(row.header_mode || "")),
    headerCode: String(row.header_code || ""),
    footerMode: slotMode(String(row.footer_mode || "")),
    footerCode: String(row.footer_code || ""),
  }));
}

export async function loadSiteScriptSettings() {
  const [header, footer, enabled] = await Promise.all([
    getSetting("site_header_scripts"),
    getSetting("site_footer_scripts"),
    getSetting("site_scripts_enabled"),
  ]);
  return {
    enabled: enabled !== "off",
    header: String(header || ""),
    footer: String(footer || ""),
  };
}

export async function saveSiteScripts(input: {
  actorId: string;
  enabled: boolean;
  header: string;
  footer: string;
  kinds: KindScripts[];
}) {
  const header = clipScript(input.header);
  const footer = clipScript(input.footer);
  await setSetting("site_header_scripts", header);
  await setSetting("site_footer_scripts", footer);
  await setSetting("site_scripts_enabled", input.enabled ? "on" : "off");
  for (const kind of input.kinds) {
    await query(
      "UPDATE content_kinds SET header_mode = ?, header_code = ?, footer_mode = ?, footer_code = ? WHERE kind_key = ?",
      [slotMode(kind.headerMode), clipScript(kind.headerCode), slotMode(kind.footerMode), clipScript(kind.footerCode), kind.key],
    );
  }
  await setSetting("cache_generation", String(Date.now()));
  await recordAudit({ actorId: input.actorId, action: "scripts.save", targetType: "site", targetId: "scripts", result: "ok" });
}

function fromRow(row: Record<string, string | number | null>, published: boolean) {
  const modeKey = published ? "published_script_mode" : "script_mode";
  const headerKey = published ? "published_header_scripts" : "header_scripts";
  const footerKey = published ? "published_footer_scripts" : "footer_scripts";
  return {
    kindKey: String(row.kind_key || "page"),
    mode: pageScriptMode(String(row[modeKey] || "type")),
    header: String(row[headerKey] || ""),
    footer: String(row[footerKey] || ""),
  };
}

export async function scriptsForPath(pathname: string) {
  const empty = { header: "", footer: "" };
  const site = await loadSiteScriptSettings();
  const kinds = await listKindScripts();
  let page: { kindKey: string; mode: PageScriptMode; header: string; footer: string } | null = null;
  if (pathname.startsWith("/preview/")) {
    const row = await getPage(pathname.slice("/preview/".length));
    if (row) page = fromRow(row, false);
  } else if (pathname === "/") {
    const row = await homepage();
    if (row) page = fromRow(row, true);
  } else {
    const slug = pathname.replace(/^\//, "");
    if (slug) {
      const row = await publicPageBySlug(slug);
      if (row) page = fromRow(row, true);
    }
  }
  if (!page) return empty;
  const kind = kinds.find((item) => item.key === page.kindKey) || { headerMode: "inherit" as SlotMode, headerCode: "", footerMode: "inherit" as SlotMode, footerCode: "" };
  return gatePrintedScripts(resolvePrinted({
    enabled: site.enabled,
    siteHeader: site.header,
    siteFooter: site.footer,
    typeHeaderMode: kind.headerMode,
    typeHeaderCode: kind.headerCode,
    typeFooterMode: kind.footerMode,
    typeFooterCode: kind.footerCode,
    pageMode: page.mode,
    pageHeader: page.header,
    pageFooter: page.footer,
  }));
}
