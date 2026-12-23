import { readReportLayout } from "@/app/admin/analytics/actions";
import { HeadingHelp } from "@/components/HeadingHelp";
import { VisitCampaigns, VisitDevices, VisitPages, VisitPeople, VisitSources } from "@/components/VisitBoard";
import { VisitRanges, VisitTabs } from "@/components/VisitTabs";
import { getSetting, visitReport } from "@/lib/data/operations";
import { formatSiteTime } from "@/lib/site-time";
import { formatVisitDuration, formatVisitRate } from "@/lib/visit-source";
import { requireStaff } from "@/lib/session";
import { notFound } from "next/navigation";

function visitSince(range: string | undefined) {
  const days = range === "7" || range === "90" ? Number(range) : 28;
  return { days: String(days), since: new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString() };
}

export default async function SiteVisitsPage({ searchParams }: { searchParams: Promise<{ tab?: string; range?: string }> }) {
  const { tab, range } = await searchParams;
  const { person, caps } = await requireStaff();
  if (!caps.has("pages.publish") && !caps.has("install.settings") && !caps.has("operators.manage")) notFound();
  const current = tab === "pages" || tab === "visitors" ? tab : "overview";
  const period = visitSince(range);
  const [report, zone, sources, devices, campaigns, pages, people] = await Promise.all([
    visitReport(period.since),
    getSetting("site_timezone"),
    readReportLayout(person.id, "visits-sources", ["source", "sessions", "views"], "sessions", "desc"),
    readReportLayout(person.id, "visits-devices", ["device", "visitors"], "visitors", "desc"),
    readReportLayout(person.id, "visits-campaigns", ["campaign", "sessions"], "sessions", "desc"),
    readReportLayout(person.id, "visits-pages", ["path", "title", "views", "visitors", "entrances", "bounce", "time"], "views", "desc"),
    readReportLayout(person.id, "visits-people", ["name", "email", "views", "lastSeen"], "views", "desc"),
  ]);
  return (
    <main>
      <HeadingHelp title="Site visits" text="Public pages measured for this period. A session lasts 30 minutes. Bounce rate is a session that opened one page. Average time is how long a page stayed open, up to 30 minutes. A signed-in person is named on Visitors. Someone who has not accepted analytics is left out when that choice is on." />
      <VisitTabs current={current} range={period.days} />
      <VisitRanges current={period.days} tab={current} />
      {current === "overview" ? (
        <>
          <ul className="visit-stats">
            <li><span>Visits</span><strong>{report.views}</strong></li>
            <li><span>Visitors</span><strong>{report.visitors}</strong></li>
            <li><span>Sessions</span><strong>{report.sessions}</strong></li>
            <li><span>Bounce rate</span><strong>{formatVisitRate(report.bounced, report.sessions)}</strong></li>
            <li><span>Avg. time</span><strong>{formatVisitDuration(report.avgMs)}</strong></li>
          </ul>
          <p className="muted">{report.newVisitors} new, {report.returningVisitors} returning.</p>
          <VisitSources rows={report.sources} layout={sources} />
          <VisitDevices rows={report.devices} layout={devices} />
          <VisitCampaigns rows={report.campaigns} layout={campaigns} />
        </>
      ) : null}
      {current === "pages" ? <VisitPages rows={report.pages} layout={pages} /> : null}
      {current === "visitors" ? (
        <VisitPeople rows={report.visitorsKnown.map((row) => ({ ...row, seen: formatSiteTime(row.lastSeen, zone || "") }))} layout={people} />
      ) : null}
    </main>
  );
}
