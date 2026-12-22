import { manageableCompanies, membershipCompanyIds } from "@/lib/data/operations";
import { type HelpRequestType } from "@/lib/help-request-kind";
import { loadSiteProfile } from "@/lib/site-profile";

export const HELP_PORTAL_ID = "22211562";
export const HELP_FORM_ID = "e771dd78-4785-4653-a42e-b8a243a4fe63";
export const HELP_PRODUCT = "Smithworks CP";

export function helpFields(input: { name: string; email: string; type: HelpRequestType; message: string; page: string; site: string; company: string }) {
  return [
    { name: "email", value: input.email },
    { name: "message", value: input.message },
    { name: "get_help_type", value: input.type },
    { name: "get_help_site", value: input.site },
    { name: "get_help_person", value: input.name },
    { name: "get_help_company", value: input.company || "None" },
    { name: "get_help_page", value: input.page || "Unknown" },
    { name: "get_help_product", value: HELP_PRODUCT },
  ];
}

export async function sendHelpRequest(input: { name: string; email: string; personId: string; type: HelpRequestType; message: string; page: string }) {
  const [site, companyIds, companies] = await Promise.all([
    loadSiteProfile(),
    membershipCompanyIds(input.personId),
    manageableCompanies(input.personId),
  ]);
  const company = companies.filter((item) => companyIds.includes(item.id)).map((item) => item.name).join(", ");
  const page = input.page.trim().slice(0, 500);
  const fields = helpFields({ ...input, message: input.message.trim(), page, site: site.name, company });
  const response = await fetch(`https://api.hsforms.com/submissions/v3/integration/submit/${HELP_PORTAL_ID}/${HELP_FORM_ID}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fields,
      context: page.startsWith("http") ? { pageUri: page, pageName: "Get help" } : undefined,
    }),
  });
  if (!response.ok) throw new Error("Get help could not be sent.");
}
