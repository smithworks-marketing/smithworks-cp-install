import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/session";
import { siteTimeZone } from "@/lib/site-time";
import { SETUP_DEFAULTS, setupWizardOpen } from "@/lib/setup-wizard";
import { finishSetupAction } from "./actions";

export default async function SetupWizardPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (!(await setupWizardOpen())) redirect("/admin");
  const { error } = await searchParams;
  await requireStaff();
  const zone = siteTimeZone(null);
  const zones = Intl.supportedValuesOf("timeZone");
  const choices = zones.includes(zone) ? zones : [zone, ...zones];
  return (
    <main>
      <h1>Set up this site</h1>
      <p>This starts like the Smithworks site. The choices below are already set. Change one when this site needs something else. The logo can be added later on the theme screen.</p>
      {error ? <p className="error">{error}</p> : null}
      <form action={finishSetupAction} className="panel site-info">
        <h2>Site</h2>
        <label htmlFor="setup-name">Site name <span className="required-mark" aria-hidden="true">*</span></label>
        <input id="setup-name" name="siteName" required maxLength={80} />
        <label htmlFor="setup-description">Site description</label>
        <input id="setup-description" name="siteDescription" maxLength={160} placeholder="Customer portal" />
        <label htmlFor="setup-organization">Organization <span className="required-mark" aria-hidden="true">*</span></label>
        <input id="setup-organization" name="organization" required maxLength={80} />
        <label htmlFor="setup-timezone">Timezone <span className="required-mark" aria-hidden="true">*</span></label>
        <select id="setup-timezone" name="timezone" defaultValue={zone} required>
          {choices.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <h2>Contact</h2>
        <p className="muted">Address, phone, and email are required before this site can send mail.</p>
        <label htmlFor="setup-email">Site Default Email <span className="required-mark" aria-hidden="true">*</span></label>
        <input id="setup-email" name="siteEmail" type="email" required maxLength={120} />
        <label htmlFor="setup-phone">Phone <span className="required-mark" aria-hidden="true">*</span></label>
        <input id="setup-phone" name="sitePhone" required maxLength={40} />
        <label htmlFor="setup-address-1">Address 1 <span className="required-mark" aria-hidden="true">*</span></label>
        <input id="setup-address-1" name="siteAddress1" required maxLength={120} />
        <label htmlFor="setup-address-2">Address 2</label>
        <input id="setup-address-2" name="siteAddress2" maxLength={120} />
        <label htmlFor="setup-city">City <span className="required-mark" aria-hidden="true">*</span></label>
        <input id="setup-city" name="siteCity" required maxLength={80} />
        <label htmlFor="setup-state">State <span className="required-mark" aria-hidden="true">*</span></label>
        <input id="setup-state" name="siteState" required maxLength={80} />
        <label htmlFor="setup-postal">Postal code <span className="required-mark" aria-hidden="true">*</span></label>
        <input id="setup-postal" name="sitePostal" required maxLength={20} />
        <label htmlFor="setup-country">Country <span className="required-mark" aria-hidden="true">*</span></label>
        <input id="setup-country" name="siteCountry" required maxLength={80} />
        <h2>What this site includes</h2>
        <label className="nav-menu-check"><input type="checkbox" name="publicHome" value="1" defaultChecked={SETUP_DEFAULTS.publicHome} /> Public homepage at /</label>
        <label className="nav-menu-check"><input type="checkbox" name="blog" value="1" defaultChecked={SETUP_DEFAULTS.blog} /> Blog at /blog, with a Blog item on the menu</label>
        <label className="nav-menu-check"><input type="checkbox" name="email" value="1" defaultChecked={SETUP_DEFAULTS.email} /> Send email</label>
        <label className="nav-menu-check"><input type="checkbox" name="contactForm" value="1" defaultChecked={SETUP_DEFAULTS.contactForm} /> Contact form</label>
        <label className="nav-menu-check"><input type="checkbox" name="hubspot" value="1" defaultChecked={SETUP_DEFAULTS.hubspot} /> HubSpot</label>
        <label className="nav-menu-check"><input type="checkbox" name="ai" value="1" defaultChecked={SETUP_DEFAULTS.ai} /> AI</label>
        <label className="nav-menu-check"><input type="checkbox" name="analytics" value="1" defaultChecked={SETUP_DEFAULTS.analytics} /> Google Analytics</label>
        <label htmlFor="setup-measurement">Measurement ID</label>
        <input id="setup-measurement" name="measurementId" placeholder="G-" maxLength={20} />
        <p className="muted">The measurement ID is used when Google Analytics is checked. HubSpot turns the contact list on. Turning the contact form off also turns that list off. Turning email off turns Resend and Notifications off.</p>
        <p className="actions"><button type="submit">Finish setup</button></p>
      </form>
    </main>
  );
}
