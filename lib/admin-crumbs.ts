import { allDestinations, SECTIONS, type Destination } from "@/lib/destinations";
import { EMAIL_MODULE_LABELS, isEmailModule } from "@/lib/email-document";
import { extensionForPath } from "@/lib/extensions";
import { MODULE_STEMS, type ContentModule } from "@/lib/page-instances";

export type CrumbRecord = "page" | "email" | "template" | "email-template" | "dashboard" | "panel" | "form" | "announcement" | "extension" | "group" | "person" | "alias";

export type AdminCrumb = { label: string; href?: string; record?: { kind: CrumbRecord; id: string } };

const destinations = [...allDestinations()].sort((a, b) => b.href.length - a.href.length);

function finish(crumbs: AdminCrumb[]) {
  const next = crumbs.map((crumb) => ({ ...crumb }));
  if (next.length) delete next[next.length - 1].href;
  return next;
}

function sectionFor(group: string) {
  return SECTIONS.find((item) => item.group === group) || null;
}

function destinationFor(path: string) {
  return destinations.find((item) => path === item.href || path.startsWith(`${item.href}/`)) || null;
}

function moduleLabel(key: string) {
  if (isEmailModule(key)) return EMAIL_MODULE_LABELS[key];
  if (key in MODULE_STEMS) return MODULE_STEMS[key as ContentModule].replace("-", " ");
  return "Module";
}

function withSection(destination: Destination, extra: AdminCrumb[]) {
  const section = sectionFor(destination.group);
  const crumbs: AdminCrumb[] = [{ label: "Admin", href: "/admin" }];
  if (section) crumbs.push({ label: section.label, href: section.href });
  crumbs.push({ label: destination.label, href: destination.href }, ...extra);
  return finish(crumbs);
}

function deeper(path: string, destination: Destination): AdminCrumb[] {
  const extra = path.slice(destination.href.length).replace(/^\//, "");
  if (!extra) return [];
  const [first, second] = extra.split("/");
  switch (destination.href) {
    case "/admin/pages":
      if (first === "new") return [{ label: "New page" }];
      if (first === "types") return [{ label: "Types" }];
      if (first === "aliases" && !second) return [{ label: "Aliases" }];
      if (first === "aliases" && second) return [{ label: "Aliases", href: "/admin/pages/aliases" }, { label: "Alias", record: { kind: "alias", id: second } }];
      return [{ label: "Page", record: { kind: "page", id: first } }];
    case "/admin/emails":
      if (first === "header") return [{ label: "Email header" }];
      if (first === "footer") return [{ label: "Email footer" }];
      return [{ label: "Email", record: { kind: "email", id: first } }];
    case "/admin/templates":
      if (first === "email" && !second) return [{ label: "Email templates" }];
      if (first === "email" && second) return [{ label: "Email templates", href: "/admin/templates/email" }, { label: "Template", record: { kind: "email-template", id: second } }];
      return [{ label: "Template", record: { kind: "template", id: first } }];
    case "/admin/modules":
      if (first === "email" && !second) return [{ label: "Email modules" }];
      if (first === "email" && second) return [{ label: "Email modules", href: "/admin/modules/email" }, { label: moduleLabel(second) }];
      return [{ label: moduleLabel(first) }];
    case "/admin/dashboards":
      if (second === "preview") return [{ label: "Dashboard", href: `/admin/dashboards/${first}`, record: { kind: "dashboard", id: first } }, { label: "Preview" }];
      return [{ label: "Dashboard", record: { kind: "dashboard", id: first } }];
    case "/admin/panels":
      return [{ label: "Panel", record: { kind: "panel", id: first } }];
    case "/admin/forms":
      return [{ label: "Form", record: { kind: "form", id: first } }];
    case "/admin/announcements":
      if (first === "new") return [{ label: "New announcement" }];
      return [{ label: "Announcement", record: { kind: "announcement", id: first } }];
    case "/admin/extensions":
      return [{ label: "Extension", record: { kind: "extension", id: first } }];
    case "/admin/groups":
      return [{ label: "Team", record: { kind: "group", id: first } }];
    case "/admin/organizations":
      return [{ label: "Organization" }];
    case "/admin/hubspot/organizations":
      if (first) return [{ label: "Organization" }];
      return [];
    default:
      return [];
  }
}

export function adminCrumbs(pathname: string): AdminCrumb[] {
  const path = pathname.split("?")[0].replace(/\/$/, "") || "/";
  if (path === "/account" || path.startsWith("/account/")) return finish([{ label: "Admin", href: "/admin" }, { label: "Account" }]);
  if (path === "/admin") return [{ label: "Admin" }];
  if (path === "/admin/docs" || path === "/admin/docs/index") return finish([{ label: "Admin", href: "/admin" }, { label: "Documentation" }]);
  if (path === "/admin/docs/source") return finish([{ label: "Admin", href: "/admin" }, { label: "Documentation", href: "/admin/docs" }, { label: "Text copy" }]);
  if (path === "/admin/help") return finish([{ label: "Admin", href: "/admin" }, { label: "Help" }]);
  const person = path.match(/^\/admin\/people\/([^/]+)$/);
  if (person && person[1] !== "list" && person[1] !== "permissions") {
    return finish([
      { label: "Admin", href: "/admin" },
      { label: "People", href: "/admin/people" },
      { label: "User Accounts", href: "/admin/people/list" },
      { label: "Account", record: { kind: "person", id: person[1] } },
    ]);
  }
  const destination = destinationFor(path);
  if (destination) return withSection(destination, deeper(path, destination));
  const section = SECTIONS.find((item) => path === item.href || path.startsWith(`${item.href}/`));
  if (section) return finish([{ label: "Admin", href: "/admin" }, { label: section.label }]);
  const extension = extensionForPath(path);
  if (extension) {
    return finish([
      { label: "Admin", href: "/admin" },
      { label: "Settings", href: "/admin/settings" },
      { label: "Extensions", href: "/admin/extensions" },
      { label: extension.name },
    ]);
  }
  return finish([{ label: "Admin", href: "/admin" }, { label: "Admin" }]);
}
