export function NotFoundTabs({ current, errors, page }: { current: "errors" | "page"; errors: boolean; page: boolean }) {
  return (
    <div className="page-subtabs" role="tablist" aria-label="Page not found">
      {errors ? <a role="tab" aria-current={current === "errors" ? "page" : undefined} href="/admin/analytics/not-found">Errors</a> : null}
      {page ? <a role="tab" aria-current={current === "page" ? "page" : undefined} href="/admin/analytics/not-found?tab=page">Configure Page</a> : null}
    </div>
  );
}
