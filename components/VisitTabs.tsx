export function VisitTabs({ current, range }: { current: "overview" | "pages" | "visitors"; range: string }) {
  const query = range === "28" ? "" : `range=${range}`;
  const href = (tab: string) => {
    const parts = [tab === "overview" ? "" : `tab=${tab}`, query].filter(Boolean);
    return `/admin/analytics/visits${parts.length ? `?${parts.join("&")}` : ""}`;
  };
  return (
    <div className="page-subtabs" role="tablist" aria-label="Site visits">
      <a role="tab" aria-current={current === "overview" ? "page" : undefined} href={href("overview")}>Overview</a>
      <a role="tab" aria-current={current === "pages" ? "page" : undefined} href={href("pages")}>Pages</a>
      <a role="tab" aria-current={current === "visitors" ? "page" : undefined} href={href("visitors")}>Visitors</a>
    </div>
  );
}

export function VisitRanges({ current, tab }: { current: string; tab: "overview" | "pages" | "visitors" }) {
  const href = (range: string) => {
    const parts = [tab === "overview" ? "" : `tab=${tab}`, range === "28" ? "" : `range=${range}`].filter(Boolean);
    return `/admin/analytics/visits${parts.length ? `?${parts.join("&")}` : ""}`;
  };
  return (
    <div className="visit-ranges">
      <a aria-current={current === "7" ? "page" : undefined} href={href("7")}>Last 7 days</a>
      <a aria-current={current === "28" ? "page" : undefined} href={href("28")}>Last 28 days</a>
      <a aria-current={current === "90" ? "page" : undefined} href={href("90")}>Last 90 days</a>
    </div>
  );
}
