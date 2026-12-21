"use server";

import { redirect } from "next/navigation";
import { loadResendConfig, resendBearer, resendCheckDomain, resendDomainDetails, resendSendTest } from "@/lib/data/resend";
import { organizationSending, saveOrganizationSending, sendingAccess } from "@/lib/data/ops/sending";
import { resendCheckSummary, resendDomain, resendFromEmail, resendFromName } from "@/lib/resend";
import { sendingOpen } from "@/lib/organization-sending";
import { requireStaff } from "@/lib/session";

function text(form: FormData, key: string) {
  return String(form.get(key) || "").trim();
}

function back(id: string, extra: Record<string, string> = {}) {
  const params = new URLSearchParams({ id, ...extra });
  redirect(`/admin/organizations/sending?${params.toString()}`);
}

function failure(error: unknown) {
  if (typeof error === "object" && error !== null && "digest" in error && String((error as { digest?: unknown }).digest).startsWith("NEXT_REDIRECT")) throw error;
  return error instanceof Error ? error.message : "Could not save.";
}

async function allowed(personId: string, companyId: string) {
  const access = await sendingAccess(personId);
  if (!companyId || !access.organizations.some((item) => item.id === companyId)) {
    throw new Error("That organization is not available.");
  }
  return access;
}

export async function saveSendingPaidAction(form: FormData) {
  const id = text(form, "companyId");
  const { person } = await requireStaff();
  try {
    const access = await allowed(person.id, id);
    if (!access.staff) throw new Error("Staff marks an organization paid.");
    const current = await organizationSending(id);
    await saveOrganizationSending(person.id, { ...current, paid: form.get("paid") === "1" });
  } catch (error) {
    back(id, { error: failure(error) });
  }
  back(id, { saved: "1" });
}

export async function organizationDnsAction(form: FormData) {
  const id = text(form, "companyId");
  const intent = text(form, "intent");
  const { person } = await requireStaff();
  try {
    const access = await allowed(person.id, id);
    const current = await organizationSending(id);
    if (!sendingOpen({ staff: access.staff, paid: current.paid })) throw new Error("Email sending turns on when this organization is paid.");
    if (current.paused) throw new Error("Sending is paused for this organization. Resume it before this domain can be used.");
    const site = await loadResendConfig();
    const domain = resendDomain(text(form, "domain"));
    if (site.domain && domain === site.domain) throw new Error("That domain sends the site's own mail. An organization uses its own domain.");
    if (!text(form, "fromName")) throw new Error("Enter a from name.");
    const fromName = resendFromName(text(form, "fromName"), "");
    const fromEmail = resendFromEmail(text(form, "fromEmail"), domain);
    const changed = domain !== current.domain;
    const next = {
      ...current,
      domain,
      fromName,
      fromEmail,
      domainId: changed ? "" : current.domainId,
      domainStatus: changed ? "" : current.domainStatus,
      records: changed ? [] : current.records,
      checkNote: changed ? "" : current.checkNote,
    };
    let token = "";
    try {
      token = await resendBearer(site);
    } catch {
      throw new Error("The site email connection has to be ready before this domain can be added.");
    }
    if (intent === "check") {
      if (!next.domainId) throw new Error("Get DNS records before checking them.");
      const before = next.records;
      const checked = await resendCheckDomain(token, next.domainId);
      next.domainStatus = checked.status;
      next.records = checked.records.length ? checked.records : next.records;
      next.checkNote = resendCheckSummary(before, { status: checked.status, records: next.records });
    } else if (intent === "test") {
      if (next.domainStatus !== "verified") throw new Error("Send test waits until Check DNS says the domain is verified.");
      await resendSendTest(token, { from: `${next.fromName} <${next.fromEmail}>`, to: person.email });
      next.checkNote = "A test message was sent to you.";
    } else {
      const created = await resendDomainDetails(token, domain, next.domainId);
      next.domainId = created.id || next.domainId;
      next.domainStatus = created.status || next.domainStatus;
      next.records = created.records.length ? created.records : next.records;
      next.checkNote = next.domainStatus === "verified" ? "This domain is verified." : "Add these records where this domain's DNS is managed, then Check DNS.";
    }
    await saveOrganizationSending(person.id, next);
  } catch (error) {
    back(id, { error: failure(error) });
  }
  back(id, { saved: "1" });
}
