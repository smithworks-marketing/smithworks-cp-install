export function PermissionsTabs({ current }: { current: "roles" | "authors" | "contacts" }) {
  return (
    <div className="page-subtabs" role="tablist" aria-label="Permissions and Roles">
      <a aria-current={current === "roles" ? "page" : undefined} href="/admin/people/permissions" role="tab">Roles</a>
      <a aria-current={current === "authors" ? "page" : undefined} href="/admin/people/permissions/authors" role="tab">Authors</a>
      <a aria-current={current === "contacts" ? "page" : undefined} href="/admin/people/permissions/contacts" role="tab">Contact access</a>
    </div>
  );
}
