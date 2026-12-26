"use client";

import { useEffect } from "react";
import { SavedCouldNotLoad } from "@/components/SavedCouldNotLoad";
import { isStaleBuildError, reloadForStaleBuild } from "@/lib/stale-build";
import "./globals.css";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const stale = isStaleBuildError(error);
  useEffect(() => {
    if (stale) reloadForStaleBuild();
  }, [stale]);
  return (
    <html lang="en">
      <body className="public-frame">
        {stale ? (
          <main>
            <h1>This page was updated</h1>
            <p>Reload to continue.</p>
            <p><button type="button" onClick={() => location.reload()}>Reload</button></p>
          </main>
        ) : (
          <SavedCouldNotLoad reset={reset} cover={false} />
        )}
      </body>
    </html>
  );
}
