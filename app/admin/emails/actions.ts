"use server";

import { redirect } from "next/navigation";
import {
  archiveEmailTemplate,
  createEmail,
  createEmailTemplate,
  deleteEmail,
  deleteEmailTemplate,
  saveEmail,
  saveEmailChrome,
  saveEmailModuleDefault,
  saveEmailTemplate,
} from "@/lib/data/emails";
import { OperationError } from "@/lib/data/operations";
import { readEmailInstances } from "@/lib/email-document";
import { assertExtensionEnabled } from "@/lib/extension-state";
import { requireStaff } from "@/lib/session";

function text(form: FormData, key: string) {
  return String(form.get(key) || "").trim();
}

async function requireEditor() {
  const staff = await requireStaff();
  if (!staff.caps.has("pages.draft") && !staff.caps.has("pages.publish")) throw new Error("You cannot edit emails.");
  await assertExtensionEnabled("notifications");
  return staff;
}

function instancesOf(form: FormData) {
  return readEmailInstances(text(form, "instances") || "[]");
}

export async function saveEmailModuleAction(form: FormData) {
  await requireEditor();
  const module = text(form, "module");
  try {
    const instance = instancesOf(form)[0];
    await saveEmailModuleDefault(module, instance?.settings || {});
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "Could not save";
    redirect(`/admin/modules/email/${module}?error=${encodeURIComponent(message)}`);
  }
  redirect(`/admin/modules/email/${module}?saved=1`);
}

export async function createEmailTemplateAction() {
  await requireEditor();
  const id = await createEmailTemplate("New email template");
  redirect(`/admin/templates/email/${id}`);
}

export async function saveEmailTemplateAction(form: FormData) {
  await requireEditor();
  const id = text(form, "id");
  try {
    await saveEmailTemplate({ id, title: text(form, "title"), instances: instancesOf(form) });
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "Could not save";
    redirect(`/admin/templates/email/${id}?error=${encodeURIComponent(message)}`);
  }
  redirect(`/admin/templates/email/${id}?saved=1`);
}

export async function archiveEmailTemplateAction(form: FormData) {
  await requireEditor();
  try {
    await archiveEmailTemplate(text(form, "id"));
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "Could not archive";
    redirect(`/admin/templates/email?error=${encodeURIComponent(message)}`);
  }
  redirect("/admin/templates/email");
}

export async function deleteEmailTemplateAction(form: FormData) {
  await requireEditor();
  try {
    await deleteEmailTemplate(text(form, "id"));
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "Could not delete";
    redirect(`/admin/templates/email?error=${encodeURIComponent(message)}`);
  }
  redirect("/admin/templates/email");
}

export async function createEmailAction(form: FormData) {
  await requireEditor();
  let id = "";
  try {
    id = await createEmail({ title: text(form, "title"), typeKey: text(form, "type"), templateId: text(form, "template") });
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "Could not create";
    redirect(`/admin/emails?error=${encodeURIComponent(message)}`);
  }
  redirect(`/admin/emails/${id}`);
}

export async function saveEmailAction(form: FormData) {
  await requireEditor();
  const id = text(form, "id");
  try {
    await saveEmail({
      id,
      title: text(form, "title"),
      subject: text(form, "subject"),
      preview: text(form, "preview"),
      instances: instancesOf(form),
      subscriptionId: text(form, "subscription"),
      maxWidth: text(form, "maxWidth"),
      minWidth: text(form, "minWidth"),
    });
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "Could not save";
    redirect(`/admin/emails/${id}?error=${encodeURIComponent(message)}`);
  }
  redirect(`/admin/emails/${id}?saved=1`);
}

export async function deleteEmailAction(form: FormData) {
  await requireEditor();
  try {
    await deleteEmail(text(form, "id"));
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "Could not delete";
    redirect(`/admin/emails?error=${encodeURIComponent(message)}`);
  }
  redirect("/admin/emails");
}

export async function saveEmailChromeAction(form: FormData) {
  await requireEditor();
  const slot = text(form, "slot") === "footer" ? "footer" : "header";
  try {
    await saveEmailChrome(slot, instancesOf(form));
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "Could not save";
    redirect(`/admin/emails/${slot}?error=${encodeURIComponent(message)}`);
  }
  redirect(`/admin/emails/${slot}?saved=1`);
}
