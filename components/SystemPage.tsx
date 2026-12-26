import type { ReactNode } from "react";
import { PageTemplate } from "@/components/PageTemplate";
import { activeTheme } from "@/lib/data/operations";
import { blankTemplate } from "@/lib/page-template";
import { DEFAULT_THEME_KEY } from "@/lib/theme-fields";

export async function SystemPage({ templateKey, children }: { templateKey: string; children: ReactNode }) {
  const theme = await activeTheme().catch(() => null);
  return (
    <PageTemplate
      content={blankTemplate()}
      html=""
      themeKey={theme?.theme_key || DEFAULT_THEME_KEY}
      returnTo="/"
      fileKey={templateKey}
      contentSlot={children}
    />
  );
}
