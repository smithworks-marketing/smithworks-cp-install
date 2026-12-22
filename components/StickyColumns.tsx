"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function StickyColumns({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const measure = () => {
      const cell = root.querySelector("th:first-child");
      if (!cell) return;
      root.style.setProperty("--sticky-name", `${cell.getBoundingClientRect().width}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    const cell = root.querySelector("th:first-child");
    if (cell) observer.observe(cell);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className="table-scroll sticky-cols">
      {children}
    </div>
  );
}
