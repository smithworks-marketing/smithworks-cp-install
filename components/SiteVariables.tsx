"use client";

import { createContext, useContext, type ReactNode } from "react";

const SiteVariableContext = createContext({ siteName: "", siteLogo: "" });

export function SiteVariableProvider({ siteName, siteLogo, children }: { siteName: string; siteLogo: string; children: ReactNode }) {
  return <SiteVariableContext.Provider value={{ siteName, siteLogo }}>{children}</SiteVariableContext.Provider>;
}

export function useSiteVariables() {
  return useContext(SiteVariableContext);
}
