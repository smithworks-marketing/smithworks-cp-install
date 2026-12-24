"use client";

import { useEffect } from "react";
import { initModalMotion } from "@/lib/modal-motion";

export function ModalMotionBoot() {
  useEffect(() => {
    initModalMotion();
  }, []);
  return null;
}
