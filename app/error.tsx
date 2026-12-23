"use client";

import { useEffect, useState } from "react";
import { TryAgainButton } from "@/components/TryAgainButton";
import { isStaleBuildError, reloadForStaleBuild } from "@/lib/stale-build";
import { TRY_AGAIN_START, type TryAgain } from "@/lib/try-again";

type SavedPage = { title: string; admin: boolean; before: string; html: string; after: string; tryAgain?: TryAgain };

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
    const tryAgain = saved.tryAgain || TRY_AGAIN_START;
    if (saved.admin) {
      return (
        <main className="wrap admin-theme">
          <div dangerouslySetInnerHTML={{ __html: saved.html }} />
          <TryAgainButton tryAgain={tryAgain} admin onClick={() => reset()} />
        </main>
      );
    }
    return (
      <>
        {saved.before ? <div dangerouslySetInnerHTML={{ __html: saved.before }} /> : null}
        <div id="content">
          <div dangerouslySetInnerHTML={{ __html: saved.html }} />
          <TryAgainButton tryAgain={tryAgain} admin={false} onClick={() => reset()} />
        </div>
        {saved.after ? <div dangerouslySetInnerHTML={{ __html: saved.after }} /> : null}
      </>
    );
  }
  return (
    <main>
      <h1>This page could not load</h1>
      <TryAgainButton tryAgain={TRY_AGAIN_START} admin onClick={() => reset()} />
    </main>
  );
}
