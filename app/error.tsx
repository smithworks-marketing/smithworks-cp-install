"use client";

import { useEffect } from "react";
import { SavedCouldNotLoad } from "@/components/SavedCouldNotLoad";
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
  return <SavedCouldNotLoad reset={reset} cover />;
}
