"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function BackupWatch({ running }: { running: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => router.refresh(), 2000);
    return () => window.clearInterval(timer);
  }, [running, router]);
  return null;
}
