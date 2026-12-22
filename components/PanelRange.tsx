"use client";

const PERIODS = [7, 28, 90] as const;

export function PanelRange({ panelId, period }: { panelId: string; period: 7 | 28 | 90 }) {
  function choose(next: 7 | 28 | 90) {
    if (next === period) return;
    const url = new URL(window.location.href);
    url.searchParams.set(`range-${panelId}`, String(next));
    window.location.assign(`${url.pathname}${url.search}`);
  }
  return (
    <div className="analytics-range" role="group" aria-label="Period">
      {PERIODS.map((item) => (
        <button key={item} type="button" aria-pressed={item === period} onClick={() => choose(item)}>{item} days</button>
      ))}
    </div>
  );
}
