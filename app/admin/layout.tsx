import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AppChrome } from "@/components/AppChrome";
import { PageTabProvider } from "@/components/PageTabState";
import { SiteVariableProvider } from "@/components/SiteVariables";
import { DevelopmentUpdateNotice } from "@/components/DevelopmentUpdateNotice";
import { UpdateNotice } from "@/components/UpdateNotice";
import { corePreviewActive } from "@/lib/development-core";
import { requireStaff } from "@/lib/session";
import { siteTokens } from "@/lib/site-tokens";
import { setupWizardOpen } from "@/lib/setup-wizard";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireStaff();
  const path = (await headers()).get("x-pathname") || "";
  if (path !== "/admin/start" && await setupWizardOpen()) redirect("/admin/start");
  const site = await siteTokens();
  const preview = await corePreviewActive();
  return (
    <PageTabProvider>
      <SiteVariableProvider siteName={site.siteName} siteLogo={site.siteLogo}>
        <AppChrome>
          <div className="wrap admin-theme" id="content">{preview ? <DevelopmentUpdateNotice /> : <UpdateNotice />}{children}</div>
        </AppChrome>
      </SiteVariableProvider>
    </PageTabProvider>
  );
}
