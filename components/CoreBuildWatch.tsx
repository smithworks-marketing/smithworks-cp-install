"use client";

import { useEffect, useState } from "react";
import { coreBuildSentences, coreForgeIntervalMs, coreForgeLine, coreWatchAction } from "@/lib/core-build-lines";
import "./core-build.css";

type BuildState = { state?: string; message?: string; startedAt?: string; updatedAt?: string };

export function CoreBuildWatch({ active, initial }: { active: boolean; initial?: BuildState }) {
  const [build, setBuild] = useState<BuildState>(initial || {});
  const [now, setNow] = useState(() => Date.now());
  const [line, setLine] = useState(() => coreForgeLine(0, Math.random));
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (!active) return;
    let seenBuilding = initial?.state === "building";
    const clock = window.setInterval(() => setNow(Date.now()), 1000);
    const poll = window.setInterval(async () => {
      try {
        const response = await fetch("/api/core-build", { cache: "no-store" });
        const next = response.ok ? await response.json() as BuildState : null;
        const action = coreWatchAction(seenBuilding, response.ok, next);
        if (action === "wait") return;
        if (action === "building" && next) {
          seenBuilding = true;
          setBuild(next);
          return;
        }
        window.location.reload();
      } catch {
        // The next poll tries again.
      }
    }, 5000);
    return () => {
      window.clearInterval(clock);
      window.clearInterval(poll);
    };
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const started = Date.parse(build.startedAt || "");
    let step = Number.isFinite(started) ? Math.floor(Math.max(0, Date.now() - started) / coreForgeIntervalMs) : 0;
    setLine((previous) => coreForgeLine(step, Math.random, previous));
    setShown(0);
    const timer = window.setInterval(() => {
      step += 1;
      setLine((previous) => coreForgeLine(step, Math.random, previous));
      setShown(0);
    }, coreForgeIntervalMs);
    return () => window.clearInterval(timer);
  }, [active, build.startedAt]);

  useEffect(() => {
    if (!active) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setInterval(() => {
      setShown((count) => {
        const next = still ? line.length : Math.min(count + 1, line.length);
        if (next >= line.length) window.clearInterval(timer);
        return next;
      });
    }, 35);
    return () => window.clearInterval(timer);
  }, [active, line]);

  if (!active) return null;
  const lines = coreBuildSentences({ ...build, now });
  return (
    <div className="core-forge">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcSet="/brand/blacksmith-still.png" />
        <img alt="A blacksmith hammering at an anvil" className="core-forge-smith" height={356} src="/brand/blacksmith.webp" width={346} />
      </picture>
      <p className="core-forge-line" role="status">
        <span className="core-forge-hidden">{line}</span>
        <span aria-hidden="true">{line.slice(0, shown)}</span>
        <span aria-hidden="true" className="core-forge-caret" />
      </p>
      {lines.map((item) => <p key={item}>{item}</p>)}
    </div>
  );
}
