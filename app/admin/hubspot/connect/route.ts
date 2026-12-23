import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { hubspotApp, hubspotView } from "@/lib/data/hubspot";
import { createToken } from "@/lib/data/ids";
import { hubspotAuthorizeUrl, hubspotRedirectUri, hubspotSiteOrigin } from "@/lib/hubspot";
import { hubspotCompanyId, hubspotCompanyKey, requireHubspotEditor } from "@/lib/hubspot-access";

export async function GET(request: Request) {
  const company = new URL(request.url).searchParams.get("company") || "site";
  const companyId = hubspotCompanyId(company);
  const person = await requireHubspotEditor(companyId);
  const [app, view] = await Promise.all([hubspotApp(), hubspotView(companyId)]);
  const back = companyId ? `/admin/hubspot/organizations/${company}` : "/admin/hubspot";
  if (!app.ready) return NextResponse.redirect(`${hubspotSiteOrigin()}${back}?error=${encodeURIComponent("Add the HubSpot client ID and secret first.")}`);
  if (view.ownerPersonId && view.ownerPersonId !== person.id) {
    return NextResponse.redirect(`${hubspotSiteOrigin()}${back}?error=${encodeURIComponent("The connection owner has to approve HubSpot.")}`);
  }
  const state = createToken();
  const jar = await cookies();
  jar.set("hubspot_oauth", `${state}.${hubspotCompanyKey(companyId)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: (process.env.APP_BASE_URL || "").startsWith("https://"),
    path: "/admin/hubspot",
    maxAge: 600,
  });
  return NextResponse.redirect(hubspotAuthorizeUrl(app.clientId, hubspotRedirectUri(), state));
}
