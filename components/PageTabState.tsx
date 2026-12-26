"use client";

import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from "react";

export type PageTabMark = { id: string; slug: string; homepage: boolean };

const PageTabValue = createContext<PageTabMark | null>(null);
const PageTabSetter = createContext<((page: PageTabMark | null) => void) | null>(null);

export function PageTabProvider({ children }: { children: ReactNode }) {
  const [page, setPage] = useState<PageTabMark | null>(null);
  return (
    <PageTabSetter.Provider value={setPage}>
      <PageTabValue.Provider value={page}>{children}</PageTabValue.Provider>
    </PageTabSetter.Provider>
  );
}

export function usePublishedPageTab() {
  return useContext(PageTabValue);
}

export function PublishPageTab({ id, slug, homepage }: PageTabMark) {
  const setPage = useContext(PageTabSetter);
  useLayoutEffect(() => {
    setPage?.({ id, slug, homepage });
    return () => setPage?.(null);
  }, [id, slug, homepage, setPage]);
  return null;
}
