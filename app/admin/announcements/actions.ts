"use server";

import { redirect } from "next/navigation";
import { noticeButtons } from "@/lib/announcements";
import { deleteAnnouncement, saveAnnouncement, setSetting, updateAnnouncement } from "@/lib/data/operations";
import { cleanHtml } from "@/lib/html";
import { requireStaff } from "@/lib/session";

function text(form: FormData, key: string) {
  return String(form.get(key) || "").trim();
}

function schedule(value: string, fallback: string) {
  if (!value) return fallback;
  const date = new Date(`${value}Z`);
  return Number.isNaN(date.getTime()) ? fallback : date.toISOString();
}

function payload(form: FormData) {
  const title = text(form, "title").slice(0, 255);
  const body = text(form, "body").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 1000);
  const detail = cleanHtml(text(form, "detail")).slice(0, 50000);
  const buttons = noticeButtons(text(form, "buttons"));
  const now = Date.now();
  const startsAt = schedule(text(form, "starts"), new Date(now).toISOString());
  const endsAt = schedule(text(form, "ends"), new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString());
  const surface = text(form, "surface");
  return {
    title,
    body,
    detail,
    buttons: JSON.stringify(buttons),
    startsAt,
    endsAt: endsAt > startsAt ? endsAt : new Date(new Date(startsAt).getTime() + 60 * 60 * 1000).toISOString(),
    linkPath: buttons[0]?.href || "",
    surface: surface === "customer" || surface === "staff" ? surface : "public",
    showOnPages: form.get("showOnPages") === "1",
  };
}

async function allowed() {
  const { caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("pages.publish")) throw new Error("You cannot edit announcements.");
}

export async function saveAnnouncementFormAction(form: FormData) {
  await allowed();
  const input = payload(form);
  if (!input.title) redirect("/admin/announcements/new?error=Add%20a%20title");
  const id = text(form, "id");
  if (id) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/admin/announcements?error=That%20announcement%20was%20not%20found");
    await updateAnnouncement(id, input);
    await setSetting("cache_generation", String(Date.now()));
    redirect(`/admin/announcements/${id}`);
  }
  const created = await saveAnnouncement(input);
  await setSetting("cache_generation", String(Date.now()));
  redirect(`/admin/announcements/${created}`);
}

export async function deleteAnnouncementAction(form: FormData) {
  await allowed();
  const id = text(form, "id");
  if (/^[0-9a-f-]{36}$/i.test(id)) await deleteAnnouncement(id);
  await setSetting("cache_generation", String(Date.now()));
  redirect("/admin/announcements");
}
