import { announcementDestination, announcementReturn } from "@/lib/announcements";
import { markAnnouncementRead, panelAnnouncements } from "@/lib/data/operations";
import { noticesForVisitor } from "@/lib/header-module";
import { headerVisitor } from "@/lib/header-public";
import { currentPerson } from "@/lib/session";
import { redirectTo, requestHost } from "../shared";

export async function GET(request: Request) {
  const url = new URL(request.url);
  await markVisible(url.searchParams.get("id"));
  return redirectTo(request, announcementDestination(url.searchParams.get("next")));
}

export async function POST(request: Request) {
  const form = await request.formData();
  await markVisible(form.get("id"));
  const next = form.get("next");
  const path = next ? announcementDestination(String(next)) : announcementReturn(request.headers.get("referer") || "", requestHost(request));
  return redirectTo(request, path);
}

async function markVisible(value: FormDataEntryValue | string | null) {
  const id = String(value || "").trim();
  if (!/^[A-Za-z0-9-]{1,64}$/.test(id)) return;
  const person = await currentPerson();
  if (!person) return;
  const rows = await panelAnnouncements().catch(() => []);
  const visitor = await headerVisitor(person.id);
  if (!noticesForVisitor(rows, visitor).some((row) => row.id === id)) return;
  await markAnnouncementRead(person.id, id);
}
