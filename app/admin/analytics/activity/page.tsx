import { HeadingHelp } from "@/components/HeadingHelp";
import { activityHelp, activitySince, activityViewKey, activityViews, openedReport, printedReport, savedReport, searchedReport, signedInReport } from "@/lib/activity-report";
import { enabledExtensionIds } from "@/lib/extension-state";
import { requireStaff } from "@/lib/session";
import { notFound } from "next/navigation";

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ view?: string; range?: string; mine?: string }> }) {
  const { person, caps } = await requireStaff();
  if (!caps.has("pages.publish") && !caps.has("install.settings") && !caps.has("operators.manage")) notFound();
  const enabled = await enabledExtensionIds();
  if (!enabled.has("activity")) notFound();
  const favoritesOn = enabled.has("favorites");
  const views = activityViews(favoritesOn);
  const query = await searchParams;
  const view = activityViewKey(query.view, favoritesOn);
  const period = activitySince(query.range);
  const includeOwn = query.mine === "1";
  const [opened, searched, saved, signedIn, printed] = await Promise.all([
    view === "opened" ? openedReport(period.since, person.id, includeOwn) : Promise.resolve([]),
    view === "searched" ? searchedReport(period.since, person.id, includeOwn) : Promise.resolve([]),
    view === "favorited" ? savedReport(period.since, person.id, includeOwn) : Promise.resolve([]),
    view === "signed-in" ? signedInReport(period.since, person.id, includeOwn) : Promise.resolve([]),
    view === "printed" ? printedReport(period.since, person.id, includeOwn) : Promise.resolve([]),
  ]);
  function href(next: { view?: string; range?: string; mine?: string }) {
    const params = new URLSearchParams();
    params.set("view", next.view || view);
    params.set("range", next.range || period.key);
    const mine = next.mine === undefined ? (includeOwn ? "1" : "") : next.mine;
    if (mine === "1") params.set("mine", "1");
    return `/admin/analytics/activity?${params.toString()}`;
  }
  return (
    <main>
      <HeadingHelp title="Activity" text={activityHelp(favoritesOn)} />
      <div className="page-subtabs" role="tablist">
        {views.map((item) => <a key={item.key} href={href({ view: item.key })} aria-current={view === item.key ? "page" : undefined} role="tab">{item.label}</a>)}
      </div>
      <p className="page-subtabs">
        <a href={href({ range: "7" })} aria-current={period.key === "7" ? "page" : undefined}>7 days</a>
        <a href={href({ range: "30" })} aria-current={period.key === "30" ? "page" : undefined}>30 days</a>
        <a href={href({ range: "all" })} aria-current={period.key === "all" ? "page" : undefined}>All</a>
        <a href={href({ mine: includeOwn ? "" : "1" })}>{includeOwn ? "Hide my activity" : "Include my activity"}</a>
      </p>
      {view === "opened" ? (
        opened.length ? <table className="data-table"><thead><tr><th>Page</th><th>Opened</th></tr></thead><tbody>{opened.map((row) => <tr key={row.path}><td>{row.title || row.path}</td><td>{row.n}</td></tr>)}</tbody></table> : <p>No opens in this period.</p>
      ) : null}
      {view === "searched" ? (
        searched.length ? <table className="data-table"><thead><tr><th>Words</th><th>Searches</th><th>Found nothing</th></tr></thead><tbody>{searched.map((row) => <tr key={row.words}><td>{row.words}</td><td>{row.n}</td><td>{row.misses}</td></tr>)}</tbody></table> : <p>No searches in this period.</p>
      ) : null}
      {view === "printed" ? (
        printed.length ? <table className="data-table"><thead><tr><th>Page</th><th>Prints</th></tr></thead><tbody>{printed.map((row) => <tr key={row.slug || row.title}><td>{row.title || row.slug}</td><td>{row.n}</td></tr>)}</tbody></table> : <p>No prints in this period.</p>
      ) : null}
      {view === "favorited" ? (
        saved.length ? <table className="data-table"><thead><tr><th>Page</th><th>Favorited by</th></tr></thead><tbody>{saved.map((row, index) => <tr key={`${row.slug}-${index}`}><td>{row.title}</td><td>{row.name || row.email}</td></tr>)}</tbody></table> : <p>No favorites in this period.</p>
      ) : null}
      {view === "signed-in" ? (
        signedIn.length ? <table className="data-table"><thead><tr><th>Person</th><th>Sign-ins</th></tr></thead><tbody>{signedIn.map((row) => <tr key={row.email}><td>{row.name || row.email}</td><td>{row.n}</td></tr>)}</tbody></table> : <p>No sign-ins in this period.</p>
      ) : null}
    </main>
  );
}
