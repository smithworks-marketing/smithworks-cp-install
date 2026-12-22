"use client";

import { useEffect } from "react";
import { bindFormSubmit } from "@/lib/form-submit";

export function FormSubmitBoot() {
  useEffect(() => bindFormSubmit(document), []);
  return null;
}
