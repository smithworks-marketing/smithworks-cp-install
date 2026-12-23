"use client";

import { useEffect } from "react";
import { isStaleBuildError, reloadForStaleBuild } from "@/lib/stale-build";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const stale = isStaleBuildError(error);
  useEffect(() => {
    if (stale) reloadForStaleBuild();
  }, [stale]);
  return (
    <html lang="en">
      <body>
        {stale ? (
          <main>
            <h1>This page was updated</h1>
            <p>Reload to continue.</p>
            <p><button type="button" onClick={() => location.reload()}>Reload</button></p>
          </main>
        ) : (
          <main>
            <h1>This page could not load</h1>
            <p><button type="button" onClick={() => reset()}>Try again</button></p>
          </main>
        )}
      </body>
    </html>
  );
}
