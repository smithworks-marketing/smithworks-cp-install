import { adminCrumbs, type AdminCrumb } from "@/lib/admin-crumbs";
import { showsAdminCrumbs, type AdminCrumbView } from "@/lib/admin-crumb-view";
import { getDashboard } from "@/lib/data/dashboards";
import { getEmail, getEmailTemplate } from "@/lib/data/emails";
import { getPanel } from "@/lib/data/panels";
import { getAnnouncement, getForm, getGroup, getManagedAlias, getPage, personById } from "@/lib/data/operations";
import { getTemplate } from "@/lib/data/templates";
import { extensionById } from "@/lib/extensions";

function text(value: string | number | null | undefined) {
  return typeof value === "string" ? value : "";
}

async function recordLabel(crumb: AdminCrumb) {
  const record = crumb.record;
  if (!record) return crumb.label;
  if (record.kind === "page") return text((await getPage(record.id))?.title) || "Page";
  if (record.kind === "email") return (await getEmail(record.id))?.title || "Email";
  if (record.kind === "template") return (await getTemplate(record.id))?.title || "Template";
  if (record.kind === "email-template") return (await getEmailTemplate(record.id))?.title || "Template";
  if (record.kind === "dashboard") return (await getDashboard(record.id))?.title || "Dashboard";
  if (record.kind === "panel") return (await getPanel(record.id))?.title || "Panel";
  if (record.kind === "form") return (await getForm(record.id))?.title || "Form";
  if (record.kind === "announcement") return (await getAnnouncement(record.id))?.title || "Announcement";
  if (record.kind === "group") return (await getGroup(record.id))?.name || "Team";
  if (record.kind === "person") return (await personById(record.id))?.name || "Account";
  if (record.kind === "alias") return (await getManagedAlias(record.id))?.path || "Alias";
  return extensionById(record.id)?.name || "Extension";
}

export async function resolveAdminCrumbs(pathname: string): Promise<AdminCrumbView[]> {
  if (!showsAdminCrumbs(pathname)) return [];
  const crumbs = adminCrumbs(pathname);
  const labels = await Promise.all(crumbs.map((crumb) => recordLabel(crumb)));
  return crumbs.map((crumb, index) => {
    const label = labels[index] || crumb.label;
    return crumb.href ? { label, href: crumb.href } : { label };
  });
}
