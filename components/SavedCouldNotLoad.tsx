"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { SiteErrorFrame, SiteErrorStyles } from "@/components/SiteErrorFrame";
import { TryAgainButton } from "@/components/TryAgainButton";
import { fetchCouldNotLoadPage, savedTryAgain, type SavedCouldNotLoadPage } from "@/lib/could-not-load-fetch";

export function SavedCouldNotLoad({ reset, cover }: { reset: () => void; cover: boolean }) {
  const [saved, setSaved] = useState<SavedCouldNotLoadPage | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
    let gone = false;
    (async () => {
      while (!gone) {
        const body = await fetchCouldNotLoadPage(location.pathname);
        if (gone) return;
        if (body) {
          setSaved(body);
          if (body.title) document.title = body.title;
          return;
        }
      }
    })();
    return () => { gone = true; };
  }, []);
  const publicClass = saved?.publicClass || "public-frame";
  const variables = saved?.variables || {};
  const page = (
    <>
      <SiteErrorFrame publicClass={publicClass} variables={variables} cover={cover} />
      <SiteErrorStyles themeCss={saved?.themeCss} fontCss={saved?.fontCss} />
      {saved ? (
        <>
          {saved.before ? <div dangerouslySetInnerHTML={{ __html: saved.before }} /> : null}
          <div id="content">
            <div dangerouslySetInnerHTML={{ __html: saved.html }} />
            <TryAgainButton tryAgain={savedTryAgain(saved)} admin={false} onClick={() => reset()} />
          </div>
          {saved.after ? <div dangerouslySetInnerHTML={{ __html: saved.after }} /> : null}
        </>
      ) : null}
    </>
  );
  if (!cover || !ready) return page;
  return createPortal(<div data-site-error-root="">{page}</div>, document.body);
}
