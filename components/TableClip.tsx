"use client";

import { useState } from "react";
import { PopupTip, popupPlace } from "@/components/PopupTip";

export function TableClip({ text, href, cap = false }: { text: string; href?: string; cap?: boolean }) {
  const [place, setPlace] = useState<ReturnType<typeof popupPlace> | null>(null);
  function show(event: React.SyntheticEvent<HTMLElement>) {
    setPlace(popupPlace(event.currentTarget.getBoundingClientRect()));
  }
  const className = cap ? "table-clip is-cap" : "table-clip";
  const body = (
    <>
      <span className="table-clip-text">{text}</span>
      <PopupTip text={text} place={place} />
    </>
  );
  if (href) {
    return (
      <a className={className} href={href} onMouseEnter={show} onMouseLeave={() => setPlace(null)} onFocus={show} onBlur={() => setPlace(null)}>
        {body}
      </a>
    );
  }
  return (
    <span className={className} onMouseEnter={show} onMouseLeave={() => setPlace(null)}>
      {body}
    </span>
  );
}
