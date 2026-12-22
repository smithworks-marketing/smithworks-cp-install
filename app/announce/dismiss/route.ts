import { cookies } from "next/headers";
import { announcementReturn, NOTICE_COOKIE, rememberDismiss, showsOnPages, siteToday } from "@/lib/announcements";
import { activeAnnouncements, dismissAnnouncement, getSetting } from "@/lib/data/operations";
import { noticesForVisitor } from "@/lib/header-module";
import { headerVisitor } from "@/lib/header-public";
import { currentPerson } from "@/lib/session";
import { redirectTo, requestHost } from "../shared";

export async function POST(request: Request) {
  const form = await request.formData();
  const id = cleanId(form.get("id"));
  const back = announcementReturn(request.headers.get("referer") || "", requestHost(request));
  if (id) {
    const person = await currentPerson();
    const visible = await visibleNotice(id, person?.id || null);
    if (visible && showsOnPages(visible)) {
      const day = siteToday(await getSetting("site_timezone"));
      if (person) await dismissAnnouncement(person.id, id, day);
      const jar = await cookies();
      const next = rememberDismiss(jar.get(NOTICE_COOKIE)?.value, id, day);
      const response = redirectTo(request, back);
      response.cookies.set(NOTICE_COOKIE, next, {
        httpOnly: true,
        sameSite: "lax",
        secure: (process.env.APP_BASE_URL || "").startsWith("https://"),
        path: "/",
        maxAge: 60 * 60 * 48,
      });
      return response;
    }
  }
  return redirectTo(request, back);
}

async function visibleNotice(id: string, personId: string | null) {
  const rows = await activeAnnouncements().catch(() => []);
  const visitor = await headerVisitor(personId);
  return noticesForVisitor(rows, visitor).find((row) => row.id === id) || null;
}

function cleanId(value: FormDataEntryValue | null) {
  const id = String(value || "").trim();
  return /^[A-Za-z0-9-]{1,64}$/.test(id) ? id : "";
}
