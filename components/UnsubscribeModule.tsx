import type { CSSProperties, ReactNode } from "react";
import { unsubscribeSurfaces } from "@/lib/unsubscribe-render";
import type { UnsubscribeContent } from "@/lib/unsubscribe-module";

export function UnsubscribeModule({ content, children }: { content: UnsubscribeContent; children: ReactNode }) {
  const frame = unsubscribeSurfaces(content);
  return (
    <section className={frame.sectionClass} id={frame.moduleId || undefined} data-link-color={frame.linkContext || undefined} style={frame.sectionStyle as CSSProperties}>
      <div className={frame.outerClass} style={frame.outerStyle as CSSProperties}>
        {frame.overlay ? <span className="sw-unsubscribe-overlay" aria-hidden="true" /> : null}
        <div className={frame.innerClass} style={frame.innerStyle as CSSProperties}>
          {frame.innerOverlay ? <span className="sw-unsubscribe-overlay" aria-hidden="true" /> : null}
          {frame.heading ? <h1>{frame.heading}</h1> : null}
          {frame.intro ? <p className="sw-unsubscribe-intro">{frame.intro}</p> : null}
          {children}
        </div>
      </div>
    </section>
  );
}
