"use server";

import { redirect } from "next/navigation";
import { loadResendConfig, resendBearer, resendDomainList, resendRemoveDomain } from "@/lib/data/resend";
import { listOrganizationSending, organizationSending, saveOrganizationSending } from "@/lib/data/ops/sending";
import { requireStaff } from "@/lib/session";

function text(form: FormData, key: string) {
  return String(form.get(key) || "").trim();
}

function back(extra: Record<string, string> = {}) {
  const params = new URLSearchParams({ tab: "organizations", ...extra });
  redirect(`/admin/extensions/resend?${params.toString()}`);
}

function failure(error: unknown) {
  if (typeof error === "object" && error !== null && "digest" in error && String((error as { digest?: unknown }).digest).startsWith("NEXT_REDIRECT")) throw error;
  return error instanceof Error ? error.message : "Could not save.";
}

async function staffOrganization(companyId: string) {
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) throw new Error("You cannot change Resend.");
  const rows = await listOrganizationSending();
  if (!rows.some((row) => row.companyId === companyId)) throw new Error("That organization is not available.");
  return person;
}

export async function removeOrganizationDomainAction(form: FormData) {
  const id = text(form, "companyId");
  try {
    const person = await staffOrganization(id);
    const current = await organizationSending(id);
    const site = await loadResendConfig();
    if ((site.domain && current.domain === site.domain) || (site.domainId && current.domainId && current.domainId === site.domainId)) {
      throw new Error("That domain sends the site's mail.");
    }
    let token = "";
    try {
      token = await resendBearer(site);
    } catch {
      throw new Error("The site email connection has to be ready before a domain can be removed.");
    }
    let remoteId = current.domainId;
    if (!remoteId && current.domain) {
      const listed = await resendDomainList(token);
      remoteId = listed.find((item) => item.name === current.domain)?.id || "";
    }
    if (remoteId && remoteId === site.domainId) throw new Error("That domain sends the site's mail.");
    if (remoteId) await resendRemoveDomain(token, remoteId);
    await saveOrganizationSending(person.id, {
      ...current,
      paused: false,
      domain: "",
      fromName: "",
      fromEmail: "",
      domainId: "",
      domainStatus: "",
      records: [],
      checkNote: remoteId ? "Removed from Resend." : "No domain was on Resend.",
    });
  } catch (error) {
    back({ error: failure(error) });
  }
  back({ saved: "1" });
}

export async function removeOrganizationPaidAction(form: FormData) {
  const id = text(form, "companyId");
  try {
    const person = await staffOrganization(id);
    const current = await organizationSending(id);
    await saveOrganizationSending(person.id, { ...current, paid: false, paused: true });
  } catch (error) {
    back({ error: failure(error) });
  }
  back({ saved: "1" });
}

export async function pauseOrganizationDomainAction(form: FormData) {
  const id = text(form, "companyId");
  try {
    const person = await staffOrganization(id);
    const current = await organizationSending(id);
    if (!current.domain && !current.domainId) throw new Error("There is no domain to pause.");
    const paused = text(form, "paused") === "1";
    await saveOrganizationSending(person.id, {
      ...current,
      paused,
      checkNote: paused ? "Paused. The domain stays on Resend." : "Resumed.",
    });
  } catch (error) {
    back({ error: failure(error) });
  }
  back({ saved: "1" });
}
