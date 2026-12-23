"use client";

import { useEffect } from "react";
import { initCardsSliders } from "@/lib/cards-slider";

export function CardsSliderBoot() {
  useEffect(() => {
    const run = () => initCardsSliders(document);
    run();
    const observer = new MutationObserver(run);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return null;
}
