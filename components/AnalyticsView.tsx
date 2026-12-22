import type { AnalyticsVisual } from "@/lib/analytics-panel";

const PERIODS = [7, 28, 90] as const;

export function AnalyticsChart({ chart, empty }: { chart: Omit<AnalyticsVisual, "empty">; empty: string }) {
  if (chart.kind === "stats") {
    return (
      <>
        <ul className="analytics-figures">
          {chart.stats.map((item) => <li key={item.label}><strong>{item.value}</strong><span>{item.label}</span></li>)}
        </ul>
        {chart.note ? <p className="analytics-note">{chart.note}</p> : null}
      </>
    );
  }
  if (chart.kind === "line") {
    if (!chart.series.length) return <p>{empty}</p>;
    if (chart.series.length <= 12) {
      return <ColumnChart summary={chart.summary} columns={chart.series.map((point) => ({ label: point.label, text: String(point.value), value: point.value }))} />;
    }
    const max = Math.max(1, ...chart.series.map((point) => point.value));
    const points = chart.series.map((point, index) => {
      const x = chart.series.length === 1 ? 50 : (index / (chart.series.length - 1)) * 100;
      const y = 36 - (point.value / max) * 32;
      return `${x},${y}`;
    }).join(" ");
    const first = chart.series[0];
    const last = chart.series[chart.series.length - 1];
    return (
      <>
        <svg className="analytics-line" viewBox="0 0 100 40" role="img" aria-label={chart.summary}>
          <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
        <p className="analytics-line-axis"><span>{first?.label}</span><span>{last && last !== first ? last.label : ""}</span></p>
      </>
    );
  }
  if (!chart.bars.length) return <p>{empty}</p>;
  if (chart.mark === "columns") {
    return <ColumnChart summary={chart.summary} columns={chart.bars.map((bar) => ({ label: bar.label, text: bar.text, value: bar.value }))} />;
  }
  const max = Math.max(1, ...chart.bars.map((bar) => bar.value));
  return (
    <ul className="analytics-rows">
      {chart.bars.map((bar) => {
        const width = bar.scale === "rate" ? Math.max(0, Math.min(100, bar.value)) : (bar.value / max) * 100;
        return (
          <li key={bar.label}>
            <span>{bar.label}</span>
            <span className="analytics-row-track"><i style={{ width: `${width}%` }} /></span>
            <strong>{bar.text}</strong>
            {bar.note ? <small>{bar.note}</small> : null}
          </li>
        );
      })}
    </ul>
  );
}

export function AnalyticsTable({ columns, records, empty }: { columns: string[]; records: string[][]; empty: string }) {
  if (!records.length) return <p>{empty}</p>;
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr>
        </thead>
        <tbody>
          {records.map((record, index) => (
            <tr key={index}>{record.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PeriodMarks({ period }: { period: 7 | 28 | 90 }) {
  return (
    <span className="analytics-range">
      {PERIODS.map((item) => <span key={item} aria-pressed={item === period}>{item} days</span>)}
    </span>
  );
}

function ColumnChart({ summary, columns }: { summary: string; columns: Array<{ label: string; text: string; value: number }> }) {
  const max = Math.max(1, ...columns.map((column) => column.value));
  return (
    <div className="analytics-columns" role="img" aria-label={summary}>
      {columns.map((column) => (
        <div key={column.label}>
          <em>{column.text}</em>
          <span className="analytics-column-track"><i style={{ height: `${(column.value / max) * 100}%` }} /></span>
          <strong>{column.label}</strong>
        </div>
      ))}
    </div>
  );
}
