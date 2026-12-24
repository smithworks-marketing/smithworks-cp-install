import { announcementReturn } from "@/lib/announcements";
import { markAnnouncementRead, markAnnouncementUnread, panelAnnouncements } from "@/lib/data/operations";
import { noticesForVisitor } from "@/lib/header-module";
import { headerVisitor } from "@/lib/header-public";
import { currentPerson } from "@/lib/session";
import { NextResponse } from "next/server";
import { redirectTo, requestHost } from "../shared";

export async function POST(request: Request) {
  const form = await request.formData();
  await markListed(form.get("id"), form.get("state"));
  if (request.headers.get("accept")?.includes("application/json")) return new NextResponse(null, { status: 204 });
  return redirectTo(request, announcementReturn(request.headers.get("referer") || "", requestHost(request)));
}

async function markListed(value: FormDataEntryValue | null, state: FormDataEntryValue | null) {
  const id = String(value || "").trim();
  if (!/^[A-Za-z0-9-]{1,64}$/.test(id)) return;
  const person = await currentPerson();
  if (!person) return;
  const rows = await panelAnnouncements().catch(() => []);
  const visitor = await headerVisitor(person.id);
  if (!noticesForVisitor(rows, visitor).some((row) => row.id === id)) return;
  if (String(state || "") === "unread") await markAnnouncementUnread(person.id, id);
  else await markAnnouncementRead(person.id, id);
}
