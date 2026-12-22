import type { ReactNode } from "react";
import { AdminBar } from "@/components/AdminBar";
import { AdminBreadcrumbs } from "@/components/AdminBreadcrumbs";

export function AppChrome({ children }: { children: ReactNode }) {
  return (
    <>
      <a className="skip" href="#content">Skip to content</a>
      <AdminBar />
      <AdminBreadcrumbs />
      {children}
    </>
  );
}
