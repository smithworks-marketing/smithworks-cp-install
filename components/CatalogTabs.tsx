export function CatalogTabs({ kind, current, email }: { kind: "modules" | "templates"; current: "page" | "email"; email: boolean }) {
  const pageHref = kind === "modules" ? "/admin/modules" : "/admin/templates";
  const emailHref = kind === "modules" ? "/admin/modules/email" : "/admin/templates/email";
  const pageLabel = kind === "modules" ? "Page modules" : "Page templates";
  const emailLabel = kind === "modules" ? "Email modules" : "Email templates";
  return (
    <div className="page-subtabs" role="tablist" aria-label={kind === "modules" ? "Module lists" : "Template lists"}>
      <a role="tab" aria-current={current === "page" ? "page" : undefined} href={pageHref}>{pageLabel}</a>
      {email ? <a role="tab" aria-current={current === "email" ? "page" : undefined} href={emailHref}>{emailLabel}</a> : null}
    </div>
  );
}
