"use client";

import { useEffect, useState } from "react";
import { isStaleBuildError, reloadForStaleBuild } from "@/lib/stale-build";

type SavedPage = { title: string; admin: boolean; html: string };

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const stale = isStaleBuildError(error);
  const [saved, setSaved] = useState<SavedPage | null>(null);
  useEffect(() => {
    if (stale) {
      reloadForStaleBuild();
      return;
    }
    let gone = false;
    fetch(`/api/could-not-load?path=${encodeURIComponent(location.pathname)}`, { cache: "no-store" })
      .then((response) => response.ok ? response.json() : null)
      .then((body: SavedPage | null) => {
        if (gone || !body?.html) return;
        setSaved(body);
        if (body.title) document.title = body.title;
      })
      .catch(() => undefined);
    return () => { gone = true; };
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
  if (saved) {
    return (
      <main className={saved.admin ? "wrap admin-theme" : undefined}>
        <div dangerouslySetInnerHTML={{ __html: saved.html }} />
        <p className="actions"><button type="button" onClick={() => reset()}>Try again</button></p>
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
