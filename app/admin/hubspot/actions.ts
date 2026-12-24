"use server";

import { redirect } from "next/navigation";
import { saveHubspotApp, saveHubspotConnection, saveHubspotMap, saveMeetingLink, scanHubspotFields, syncHubspotCompany } from "@/lib/data/hubspot";
import { OperationError } from "@/lib/data/operations";
import { hubspotCompanyId, requireHubspotEditor } from "@/lib/hubspot-access";
import { requireStaff } from "@/lib/session";

function text(form: FormData, name: string) {
  return String(form.get(name) || "").trim();
}

function back(company: string, error: string) {
  const path = company ? `/admin/hubspot/organizations/${company}` : "/admin/hubspot";
  redirect(`${path}?error=${encodeURIComponent(error)}`);
}

export async function savePersonMeetingAction(form: FormData) {
  const { caps } = await requireStaff();
  const id = text(form, "id");
  if (!caps.has("presets.assign") && !caps.has("operators.manage")) redirect(`/admin/people/${id}?error=${encodeURIComponent("You cannot change this account.")}`);
  try {
    await saveMeetingLink(id, text(form, "meetingUrl"));
  } catch (error) {
    if (!(error instanceof OperationError)) throw error;
    redirect(`/admin/people/${id}?error=${encodeURIComponent(error.message)}`);
  }
  redirect(`/admin/people/${id}`);
}

export async function saveHubspotAppAction(form: FormData) {
  await requireHubspotEditor("");
  try {
    await saveHubspotApp(text(form, "clientId"), text(form, "clientSecret"));
  } catch (error) {
    if (!(error instanceof OperationError)) throw error;
    redirect(`/admin/hubspot?error=${encodeURIComponent(error.message)}`);
  }
  redirect("/admin/hubspot?saved=1");
}

export async function saveHubspotConnectionAction(form: FormData) {
  const company = text(form, "company");
  const companyId = hubspotCompanyId(company);
  await requireHubspotEditor(companyId);
  try {
    await saveHubspotConnection(companyId, {
      audience: text(form, "audience"),
      listIds: form.getAll("listId").map((value) => String(value)),
      stageGate: form.get("stageGate") === "1",
      stageLabel: text(form, "stageLabel"),
      direction: text(form, "direction"),
      conflict: text(form, "conflict"),
      deleteHere: text(form, "deleteHere"),
      deleteThere: text(form, "deleteThere"),
      ownerPersonId: text(form, "ownerId"),
    });
  } catch (error) {
    if (!(error instanceof OperationError)) throw error;
    back(company === "site" ? "" : company, error.message);
  }
  const path = company === "site" || !company ? "/admin/hubspot" : `/admin/hubspot/organizations/${company}`;
  redirect(`${path}?saved=1`);
}

export async function saveHubspotMapAction(form: FormData) {
  const company = text(form, "company");
  const companyId = hubspotCompanyId(company);
  await requireHubspotEditor(companyId);
  const rows = form.getAll("propertyKey").map((value, index) => ({
    key: String(value),
    hubspot: String(form.getAll("hubspotProperty")[index] || ""),
  }));
  try {
    await saveHubspotMap(companyId, rows);
  } catch (error) {
    if (!(error instanceof OperationError)) throw error;
    back(company === "site" ? "" : company, error.message);
  }
  const path = company === "site" || !company ? "/admin/hubspot" : `/admin/hubspot/organizations/${company}`;
  redirect(`${path}?saved=1`);
}

export async function rescanHubspotFieldsAction(form: FormData) {
  const company = text(form, "company");
  const companyId = hubspotCompanyId(company);
  await requireHubspotEditor(companyId);
  try {
    await scanHubspotFields(companyId);
  } catch (error) {
    if (!(error instanceof OperationError)) throw error;
    back(company === "site" ? "" : company, error.message);
  }
  const path = company === "site" || !company ? "/admin/hubspot" : `/admin/hubspot/organizations/${company}`;
  redirect(`${path}?saved=1`);
}

export async function syncHubspotAction(form: FormData) {
  const company = text(form, "company");
  const companyId = hubspotCompanyId(company);
  await requireHubspotEditor(companyId);
  try {
    await syncHubspotCompany(companyId, 40);
  } catch (error) {
    if (!(error instanceof OperationError)) throw error;
    back(company === "site" ? "" : company, error.message);
  }
  const path = company === "site" || !company ? "/admin/hubspot" : `/admin/hubspot/organizations/${company}`;
  redirect(`${path}?synced=1`);
}

export async function disconnectHubspotAction(form: FormData) {
  const company = text(form, "id");
  const companyId = hubspotCompanyId(company);
  await requireHubspotEditor(companyId);
  const { disconnectHubspot } = await import("@/lib/data/hubspot");
  await disconnectHubspot(companyId);
  const path = company === "site" || !company ? "/admin/hubspot" : `/admin/hubspot/organizations/${company}`;
  redirect(`${path}?saved=1`);
}
