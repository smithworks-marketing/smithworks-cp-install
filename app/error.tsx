"use client";

import { useEffect } from "react";
import { isStaleBuildError, reloadForStaleBuild } from "@/lib/stale-build";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const stale = isStaleBuildError(error);
  useEffect(() => {
    if (stale) reloadForStaleBuild();
  }, [stale]);
  if (stale) {
    return (
      <main>
        <h1>This page was updated</h1>
        <p>Reload to continue.</p>
        <p className="actions"><button type="button" onClick={() => location.reload()}>Reload</button></p>
      </main>
    );
  }
  return (
    <main>
      <h1>This page could not load</h1>
      <p className="actions"><button type="button" onClick={() => reset()}>Try again</button></p>
    </main>
  );
}
