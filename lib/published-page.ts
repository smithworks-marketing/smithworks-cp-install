function text(value: unknown) {
  return String(value ?? "");
}

export function publishedTitle(page: { title?: unknown; published_title?: unknown }) {
  const published = text(page.published_title).trim();
  return published || text(page.title);
}

export function savedDraftIsLive(page: {
  status?: unknown;
  title?: unknown;
  published_title?: unknown;
  body_html?: unknown;
  published_html?: unknown;
  meta_description?: unknown;
  published_meta_description?: unknown;
  sections_json?: unknown;
  published_sections_json?: unknown;
  summary_json?: unknown;
  published_summary_json?: unknown;
  tags_json?: unknown;
  published_tags_json?: unknown;
  script_mode?: unknown;
  published_script_mode?: unknown;
  header_scripts?: unknown;
  published_header_scripts?: unknown;
  footer_scripts?: unknown;
  published_footer_scripts?: unknown;
}) {
  if (text(page.status) !== "published") return false;
  const pairs: Array<[unknown, unknown]> = [
    [page.title, page.published_title],
    [page.body_html, page.published_html],
    [page.meta_description, page.published_meta_description],
    [page.sections_json, page.published_sections_json],
    [page.summary_json, page.published_summary_json],
    [page.tags_json, page.published_tags_json],
    [page.script_mode, page.published_script_mode],
    [page.header_scripts, page.published_header_scripts],
    [page.footer_scripts, page.published_footer_scripts],
  ];
  return pairs.every(([draft, live]) => text(draft) === text(live));
}
