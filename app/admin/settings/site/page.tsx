import { DefaultFeaturedField } from "@/components/DefaultFeaturedField";
import { DirtyForm, DirtySubmit } from "@/components/DirtyForm";
import { HeadingHelp } from "@/components/HeadingHelp";
import { siteInformationAction } from "../../actions";
import { findPersonById, getSetting, listAllPeople, listFileFolders, listLibraryFiles } from "@/lib/data/operations";
import { readSiteDescription, readSiteName } from "@/lib/site-info";
import { loadSiteContact } from "@/lib/site-tokens";
import { siteTimeZone } from "@/lib/site-time";
import { requireStaff } from "@/lib/session";

export default async function SiteInformationPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { caps } = await requireStaff();
  const [name, description, adminId, zoneSetting, imageId, contact, people, files, folders] = await Promise.all([
    getSetting("site_name"),
    getSetting("site_description"),
    getSetting("site_admin_id"),
    getSetting("site_timezone"),
    getSetting("default_featured_image"),
    loadSiteContact(),
    listAllPeople(),
    listLibraryFiles(),
    listFileFolders(),
  ]);
  const zone = siteTimeZone(zoneSetting);
  const zones = Intl.supportedValuesOf("timeZone");
  const choices = zones.includes(zone) ? zones : [zone, ...zones];
  const current = adminId ? await findPersonById(adminId) : null;
  const admins = current && !people.some((person) => person.id === current.id) ? [current, ...people] : people;
  return (
    <main>
      <HeadingHelp title="Site information" text="Dates and times use this timezone. It starts at America/Boise. Address 1, the phone, and Site Default Email are required. Address 2 is optional. An email cannot send until the required fields are saved. The default featured image is used when a page or template chooses it." />
      {error ? <p className="error">{error}</p> : null}
      {caps.has("install.settings") ? (
        <DirtyForm action={siteInformationAction} className="panel site-info">
          <div className="site-info-top">
            <div>
              <div className="site-info-field">
                <label htmlFor="site-name">Site name</label>
                <input id="site-name" name="siteName" defaultValue={readSiteName(name)} required maxLength={80} />
              </div>
              <div className="site-info-field">
                <label htmlFor="site-description">Site description</label>
                <input id="site-description" name="siteDescription" defaultValue={readSiteDescription(description)} maxLength={160} />
              </div>
              <div className="site-info-field">
                <label htmlFor="site-email">Site Default Email</label>
                <input id="site-email" name="siteEmail" type="email" defaultValue={contact.email} required maxLength={120} />
              </div>
              <div className="site-info-field">
                <label htmlFor="site-admin">Site admin</label>
                {admins.length ? (
                  <select id="site-admin" name="siteAdmin" defaultValue={current?.id || admins[0].id} required>
                    {admins.map((person) => (
                      <option key={person.id} value={person.id}>{person.name} ({person.email}){person.status === "active" ? "" : ", deactivated"}</option>
                    ))}
                  </select>
                ) : <p>Add a person before choosing a site admin.</p>}
              </div>
            </div>
            <div>
              <div className="site-info-field">
                <label htmlFor="default-featured">Default featured image</label>
                <p className="muted">A page or template can choose this picture. A template can use Your image instead, and a new page starts with that picture.</p>
                <DefaultFeaturedField
                  imageId={String(imageId || "")}
                  files={files.filter((file) => ["image/jpeg", "image/png", "image/webp"].includes(String(file.mime))).map((file) => ({ id: String(file.id), name: String(file.name), folderId: String(file.folder_id || ""), bytes: Number(file.bytes) }))}
                  folders={folders.map((folder) => ({ id: String(folder.id), name: String(folder.name), parentId: String(folder.parent_id || "") }))}
                  canDelete={caps.has("pages.draft") || caps.has("pages.publish")}
                />
              </div>
              <div className="site-info-field">
                <label htmlFor="timezone">Timezone</label>
                <select id="timezone" name="timezone" defaultValue={zone}>
                  {choices.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
                <p className="muted">Dates look like 12/13/2016, 4:55pm.</p>
              </div>
            </div>
          </div>
          <hr className="site-info-rule" />
          <div className="site-info-row site-info-address">
            <div className="site-info-field">
              <label htmlFor="site-address-1">Address 1</label>
              <input id="site-address-1" name="siteAddress1" defaultValue={contact.address1} required maxLength={120} />
            </div>
            <div className="site-info-field">
              <label htmlFor="site-address-2">Address 2</label>
              <input id="site-address-2" name="siteAddress2" defaultValue={contact.address2} maxLength={120} />
            </div>
          </div>
          <div className="site-info-row site-info-place">
            <div className="site-info-field">
              <label htmlFor="site-city">City</label>
              <input id="site-city" name="siteCity" defaultValue={contact.city} required maxLength={80} />
            </div>
            <div className="site-info-field">
              <label htmlFor="site-state">State</label>
              <input id="site-state" name="siteState" defaultValue={contact.state} required maxLength={80} />
            </div>
            <div className="site-info-field">
              <label htmlFor="site-postal">Postal code</label>
              <input id="site-postal" name="sitePostal" defaultValue={contact.postal} required maxLength={20} />
            </div>
            <div className="site-info-field">
              <label htmlFor="site-country">Country</label>
              <input id="site-country" name="siteCountry" defaultValue={contact.country} required maxLength={80} />
            </div>
          </div>
          <div className="site-info-field site-info-phone">
            <label htmlFor="site-phone">Phone</label>
            <input id="site-phone" name="sitePhone" defaultValue={contact.phone} required maxLength={40} />
          </div>
          <DirtySubmit />
        </DirtyForm>
      ) : <p>You cannot change the site information.</p>}
    </main>
  );
}
