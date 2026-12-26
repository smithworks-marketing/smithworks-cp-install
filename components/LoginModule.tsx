import type { CSSProperties, ReactNode } from "react";
import { loginSurfaces } from "@/lib/login-render";
import type { LoginContent } from "@/lib/login-module";

export function LoginModule({ content, children }: { content: LoginContent; children: ReactNode }) {
  const frame = loginSurfaces(content);
  return (
    <section className={frame.sectionClass} id={frame.moduleId || undefined} data-link-color={frame.linkContext || undefined} style={frame.sectionStyle as CSSProperties}>
      <div className={frame.outerClass} style={frame.outerStyle as CSSProperties}>
        {frame.overlay ? <span className="sw-login-overlay" aria-hidden="true" /> : null}
        <div className={frame.innerClass} style={frame.innerStyle as CSSProperties}>
          {frame.innerOverlay ? <span className="sw-login-overlay" aria-hidden="true" /> : null}
          {frame.heading ? <h1>{frame.heading}</h1> : null}
          {children}
        </div>
      </div>
    </section>
  );
}
