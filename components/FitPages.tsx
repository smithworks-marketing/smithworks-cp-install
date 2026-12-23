"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { packHeights } from "@/lib/panel-pages";

function PageArrow({ direction, disabled, onClick }: { direction: "previous" | "next"; disabled: boolean; onClick: () => void }) {
  const points = direction === "previous" ? "14,5 6,12 14,19" : "6,5 14,12 6,19";
  return (
    <button type="button" className="fit-pages-arrow" aria-label={direction === "previous" ? "Previous page" : "Next page"} disabled={disabled} onClick={onClick}>
      <svg viewBox="0 0 20 24" aria-hidden="true" focusable="false">
        <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

export function FitPages({ items, label, listClass = "", focus = null, arrows = false }: { items: ReactNode[]; label: string; listClass?: string; focus?: { index: number; token: number } | null; arrows?: boolean }) {
  const frame = useRef<HTMLDivElement>(null);
  const measure = useRef<HTMLUListElement>(null);
  const [pages, setPages] = useState<number[][]>([items.map((_, index) => index)]);
  const [page, setPage] = useState(0);
  const signature = items.length;
  const focusToken = focus?.token ?? 0;
  const focusIndex = useRef(focus?.index ?? 0);
  const seenToken = useRef<number | null>(null);
  focusIndex.current = focus?.index ?? 0;

  useLayoutEffect(() => {
    const frameEl = frame.current;
    const measureEl = measure.current;
    if (!frameEl || !measureEl) return;
    function pack() {
      if (!frameEl || !measureEl) return;
      if (frameEl.clientHeight < 8) return;
      const gap = Number.parseFloat(getComputedStyle(measureEl).rowGap || "0") || 0;
      const heights = [...measureEl.children].map((node) => (node as HTMLElement).getBoundingClientRect().height);
      const packed = packHeights(heights, frameEl.clientHeight, gap);
      setPages(packed);
      setPage((current) => {
        if (seenToken.current !== focusToken) {
          const found = packed.findIndex((group) => group.includes(focusIndex.current));
          if (found >= 0) {
            seenToken.current = focusToken;
            return found;
          }
        }
        return Math.min(current, Math.max(0, packed.length - 1));
      });
    }
    pack();
    const observer = new ResizeObserver(pack);
    observer.observe(frameEl);
    return () => observer.disconnect();
  }, [signature, focusToken]);

  const current = pages[Math.min(page, Math.max(0, pages.length - 1))] || [];
  return (
    <div className="fit-pages">
      <div className="fit-pages-frame" ref={frame}>
        <ul className={`fit-pages-measure ${listClass}`.trim()} ref={measure} inert>
          {items}
        </ul>
        <ul className={`fit-pages-view ${listClass}`.trim()}>
          {current.map((index) => items[index])}
        </ul>
      </div>
      {pages.length > 1 ? (
        <div className="fit-pages-nav">
          {arrows ? <PageArrow direction="previous" disabled={page <= 0} onClick={() => setPage((current) => Math.max(0, current - 1))} /> : null}
          <div className="fit-pages-dots" role="tablist" aria-label={label}>
            {pages.map((_, index) => (
              <button key={index} type="button" aria-label={`Page ${index + 1}`} aria-current={index === page ? "true" : undefined} onClick={() => setPage(index)} />
            ))}
          </div>
          {arrows ? <PageArrow direction="next" disabled={page >= pages.length - 1} onClick={() => setPage((current) => Math.min(pages.length - 1, current + 1))} /> : null}
        </div>
      ) : null}
    </div>
  );
}
