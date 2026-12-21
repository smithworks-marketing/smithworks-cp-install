"use client";

import type { ReactNode } from "react";
import { AiTestConnection } from "@/components/AiTestConnection";
import { testMetaConnectionAction } from "./actions";

export function TestConnection({
  canTest,
  passed = false,
  children,
  action = testMetaConnectionAction,
}: {
  canTest: boolean;
  passed?: boolean;
  children?: ReactNode;
  action?: () => Promise<{ ok: boolean; message: string }>;
}) {
  return (
    <AiTestConnection canTest={canTest} passed={passed} action={action}>
      {children}
    </AiTestConnection>
  );
}
