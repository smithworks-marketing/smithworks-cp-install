"use client";

import { useLayoutEffect } from "react";
import { usePathname } from "next/navigation";
import { usesAdminChrome } from "@/lib/admin-chrome";

export function DocumentFrame({ publicClass, variables, helpOff = false }: { publicClass: string; variables: Record<string, string>; helpOff?: boolean }) {
  const pathname = usePathname() || "";
  useLayoutEffect(() => {
    const admin = usesAdminChrome(pathname);
    document.body.className = `${admin ? "admin-body" : publicClass}${helpOff ? " help-off" : ""}`;
    for (const [key, value] of Object.entries(variables)) {
      if (admin || !value) document.body.style.removeProperty(key);
      else document.body.style.setProperty(key, value);
    }
  }, [pathname, publicClass, variables, helpOff]);
  return null;
}
