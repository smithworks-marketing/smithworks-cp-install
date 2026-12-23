import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { finishHubspotOauth } from "@/lib/data/hubspot";
import { OperationError } from "@/lib/data/operations";
import { hubspotRedirectUri, hubspotSiteOrigin } from "@/lib/hubspot";
import { hubspotCompanyId, requireHubspotEditor } from "@/lib/hubspot-access";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code") || "";
  const state = url.searchParams.get("state") || "";
  const jar = await cookies();
  const cookie = jar.get("hubspot_oauth")?.value || "";
  jar.set("hubspot_oauth", "", { httpOnly: true, sameSite: "lax", secure: (process.env.APP_BASE_URL || "").startsWith("https://"), path: "/admin/hubspot", maxAge: 0 });
  const [savedState, companyKey = ""] = cookie.split(".");
  const companyId = hubspotCompanyId(companyKey);
  const back = companyId ? `/admin/hubspot/organizations/${companyKey}` : "/admin/hubspot";
  if (!code || !state || !savedState || savedState !== state) {
    return NextResponse.redirect(`${hubspotSiteOrigin()}${back}?error=${encodeURIComponent("HubSpot did not finish the connection.")}`);
  }
  try {
    const person = await requireHubspotEditor(companyId);
    await finishHubspotOauth(companyId, person.id, code, hubspotRedirectUri());
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "HubSpot did not finish the connection.";
    return NextResponse.redirect(`${hubspotSiteOrigin()}${back}?error=${encodeURIComponent(message)}`);
  }
  return NextResponse.redirect(`${hubspotSiteOrigin()}${back}?saved=1`);
}
