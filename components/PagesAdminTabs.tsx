export function PagesAdminTabs({ current }: { current: "pages" | "types" | "aliases" }) {
  return (
    <div className="page-subtabs" role="tablist">
      <a aria-current={current === "pages" ? "page" : undefined} href="/admin/pages" role="tab">Pages</a>
      <a aria-current={current === "types" ? "page" : undefined} href="/admin/pages/types" role="tab">Types</a>
      <a aria-current={current === "aliases" ? "page" : undefined} href="/admin/pages/aliases" role="tab">Aliases</a>
    </div>
  );
}
