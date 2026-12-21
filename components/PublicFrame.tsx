import type { ReactNode } from "react";
import { GlobalFooter } from "@/components/GlobalFooter";
import { GlobalHeader } from "@/components/GlobalHeader";
export async function PublicFrame({ children, hideHeader = false, hideFooter = false, chrome = true }: { children: ReactNode; hideHeader?: boolean; hideFooter?: boolean; chrome?: boolean }) {
  return (
    <>
      {chrome ? <GlobalHeader suppressed={hideHeader} /> : null}
      {chrome ? (
        <div className="container py-4" id="content">
          {children}
        </div>
      ) : children}
      {chrome && !hideFooter ? <GlobalFooter /> : null}
    </>
  );
}
