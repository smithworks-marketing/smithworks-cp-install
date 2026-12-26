import { HeadingHelp } from "@/components/HeadingHelp";
import { FormsIndex } from "@/components/FormsIndex";
import { deliverySummary } from "@/lib/data/email-delivery";
import { getSetting, listFormPlacements, listForms, listSubmissions } from "@/lib/data/operations";
import { formatSiteTime, siteDay, siteTimeZone } from "@/lib/site-time";

function answers(payload: string) {
  let data: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(payload) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) data = parsed as Record<string, unknown>;
  } catch {
    data = {};
  }
  const text = (key: string) => String(data[key] || "").trim();
  return { first: text("first_name"), last: text("last_name"), email: text("email") };
}

export default async function FormsPage({ searchParams }: { searchParams: Promise<{ tab?: string; error?: string }> }) {
  const query = await searchParams;
  const [forms, submissions, placements, storedZone] = await Promise.all([
    listForms(),
    listSubmissions(),
    listFormPlacements(),
    getSetting("site_timezone"),
  ]);
  const zone = siteTimeZone(storedZone);
  const pages = new Map<string, Array<{ pageId: string; title: string; href: string; status: string }>>();
  for (const row of placements) {
    const list = pages.get(row.formId) || [];
    list.push({ pageId: row.pageId, title: row.title, href: row.href, status: row.status });
    pages.set(row.formId, list);
  }
  return (
    <main>
      <HeadingHelp title="Forms" text="Pages opens the pages that use that form. Submissions lists each saved request. Email shows whether that form's emails were sent. Retry sends only an email that failed or was saved." />
      <p><a href="/admin/properties">Properties</a> are the contact fields a form can set.</p>
      <FormsIndex
        zone={zone}
        initialTab={query.tab === "submissions" ? "submissions" : "forms"}
        error={query.error || ""}
        forms={forms.map((form) => ({
          id: form.id,
          title: form.title,
          created: formatSiteTime(form.created_at, zone),
          updated: formatSiteTime(form.updated_at || form.created_at, zone),
          createdSort: form.created_at || "",
          updatedSort: form.updated_at || form.created_at || "",
          pages: pages.get(form.id) || [],
        }))}
        submissions={submissions.map((row) => {
          const named = answers(row.payload_json);
          let detail: Record<string, string> | null = null;
          try {
            const parsed = JSON.parse(row.notify_detail || "null") as unknown;
            if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) detail = parsed as Record<string, string>;
          } catch {
            detail = null;
          }
          const delivery = deliverySummary(detail, row.notify_status);
          return {
            id: row.id,
            formId: row.form_id,
            form: row.title,
            when: formatSiteTime(row.created_at, zone),
            day: siteDay(row.created_at, zone),
            createdSort: row.created_at || "",
            first: named.first,
            last: named.last,
            email: named.email,
            delivery: delivery.label,
            retry: delivery.retry,
          };
        })}
      />
    </main>
  );
}
