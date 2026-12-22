"use client";

import { useRef, useState } from "react";
import { saveCrmContactAction, saveMeetingAction } from "@/app/admin/crm/actions";
import { CrmDelete } from "@/components/CrmActions";
import { EditorDialog } from "@/components/EditorDialog";
import { TableIcon } from "@/components/TableIcon";

type CatalogItem = { property_key: string; label: string; field_type: string; options: string[] };
type Activity = { id?: string; kind: string; title: string; detail: string; href: string; token?: string; created_at: string };
type Section = "name" | "contact" | "address" | "custom" | "lists" | "assignment";
type Choice = { id: string; name: string };
type Placement = { organizationId: string; ownerId: string; teamId: string; doNotEmail: boolean; hubspotSync: boolean };

const NAME_KEYS = ["first_name", "last_name", "job_title", "company"];
const CONTACT_KEYS = ["phone", "cell_phone", "website"];
const ADDRESS_KEYS = ["address_1", "city", "state", "postal", "country"];
const HELD = new Set(["email", "picture", "message", ...NAME_KEYS, ...CONTACT_KEYS, ...ADDRESS_KEYS]);

function when(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", { timeZone: "America/Boise", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).format(date);
}

function pictureSrc(value: string) {
  if (!value) return "";
  if (value.startsWith("http://") || value.startsWith("https://") || value.startsWith("/")) return value;
  return `/files/${value}?inline=1&w=800`;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = `${parts[0]?.[0] || ""}${parts[1]?.[0] || ""}`.toUpperCase();
  return letters || "?";
}

function websiteHref(value: string) {
  if (/^https?:\/\//i.test(value)) return value;
  if (value.includes(".")) return `https://${value}`;
  return "";
}

function Field({ item, value }: { item: CatalogItem; value: string }) {
  const id = `crm-${item.property_key}`;
  const name = `property:${item.property_key}`;
  if (item.field_type === "textarea") return <textarea id={id} name={name} defaultValue={value} rows={4} />;
  if (item.field_type === "checkbox") return <input id={id} name={name} type="checkbox" value="Yes" defaultChecked={value === "Yes"} />;
  if (item.field_type === "select" || item.field_type === "radio") {
    return (
      <select id={id} name={name} defaultValue={value}>
        <option value="">Choose</option>
        {item.options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    );
  }
  const type = item.field_type === "email" || item.field_type === "tel" || item.field_type === "number" || item.field_type === "date" ? item.field_type : "text";
  return <input id={id} name={name} type={type} defaultValue={value} />;
}

function Kept({
  catalog,
  fields,
  skip,
  membership,
  lists,
  email,
  placement,
}: {
  catalog: CatalogItem[];
  fields: Record<string, string>;
  skip: Set<string>;
  membership: string[];
  lists: boolean;
  email: boolean;
  placement: Placement | null;
}) {
  return (
    <>
      {email ? <input type="hidden" name="email" value={fields.email || ""} /> : null}
      {placement ? (
        <>
          <input type="hidden" name="organizationId" value={placement.organizationId} />
          <input type="hidden" name="ownerId" value={placement.ownerId} />
          <input type="hidden" name="teamId" value={placement.teamId} />
          <input type="hidden" name="doNotEmail" value={placement.doNotEmail ? "1" : "0"} />
          <input type="hidden" name="hubspotSync" value={placement.hubspotSync ? "1" : "0"} />
        </>
      ) : null}
      {catalog.filter((item) => item.property_key !== "email" && !skip.has(item.property_key)).map((item) => (
        <input key={item.property_key} type="hidden" name={`property:${item.property_key}`} value={fields[item.property_key] || ""} />
      ))}
      {lists ? membership.map((id) => <input key={id} type="hidden" name="list" value={id} />) : null}
    </>
  );
}

export function CrmRecord({
  catalog,
  fields,
  lists,
  membership,
  activity,
  manage,
  canDelete,
  canLists,
  canEditMeetings,
  everyOrganization,
  contactId,
  q,
  tab,
  placement,
  choices,
}: {
  catalog: CatalogItem[];
  fields: Record<string, string>;
  lists: Array<{ id: string; name: string }>;
  membership: string[];
  activity: Activity[];
  manage: boolean;
  canDelete: boolean;
  canLists: boolean;
  canEditMeetings: boolean;
  everyOrganization: boolean;
  contactId: string;
  q: string;
  tab: string;
  placement: Placement;
  choices: { organizations: Choice[]; people: Array<Choice & { email: string }>; teams: Choice[] };
}) {
  const file = useRef<HTMLInputElement>(null);
  const savePhoto = useRef<HTMLButtonElement>(null);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [open, setOpen] = useState<Section | "">("");
  const [pane, setPane] = useState(tab === "activity" ? "activity" : "contact");
  const [dirty, setDirty] = useState(false);
  const name = [fields.first_name, fields.last_name].filter(Boolean).join(" ") || fields.email || "New contact";
  const photo = pictureSrc(fields.picture || "");
  const custom = catalog.filter((item) => !HELD.has(item.property_key) && item.property_key !== "address_2");
  const memberNames = lists.filter((item) => membership.includes(item.id)).map((item) => item.name);
  const address = [
    fields.address_1,
    [fields.city, [fields.state, fields.postal].filter(Boolean).join(" ")].filter(Boolean).join(", "),
    fields.country,
  ].map((line) => (line || "").trim()).filter(Boolean);
  const contactRows = [
    { label: "Email", value: fields.email || "", href: fields.email ? `mailto:${fields.email}` : "" },
    { label: "Phone", value: fields.phone || "", href: fields.phone ? `tel:${fields.phone}` : "" },
    { label: "Cell phone", value: fields.cell_phone || "", href: fields.cell_phone ? `tel:${fields.cell_phone}` : "" },
    { label: "Website", value: fields.website || "", href: websiteHref(fields.website || "") },
  ].filter((row) => row.value || manage);
  function show(section: Section) {
    setDirty(false);
    setOpen(section);
  }
  function close() {
    setOpen("");
  }
  const kept = (skip: string[], keepLists = true, keepEmail = true, keepPlacement = true) => (
    <Kept catalog={catalog} fields={fields} skip={new Set(skip)} membership={membership} lists={keepLists} email={keepEmail} placement={keepPlacement ? placement : null} />
  );
  const organizationName = placement.organizationId ? choices.organizations.find((item) => item.id === placement.organizationId)?.name || "Organization" : "This site";
  const ownerName = placement.ownerId ? choices.people.find((item) => item.id === placement.ownerId)?.name || choices.people.find((item) => item.id === placement.ownerId)?.email || "Owner" : "Unassigned";
  const teamName = placement.teamId ? choices.teams.find((item) => item.id === placement.teamId)?.name || "Team" : "No team";
  return (
    <>
      <div className="page-subtabs" role="tablist" aria-label="Contact">
        <button type="button" role="tab" aria-selected={pane === "contact"} onClick={() => setPane("contact")}>Contact</button>
        <button type="button" role="tab" aria-selected={pane === "activity"} onClick={() => setPane("activity")}>Activity</button>
      </div>
      <div className="crm-record-scroll">
        {pane === "contact" ? (
          <>
          <article className="crm-card">
            <div className="crm-identity">
              {manage && contactId ? (
                <form className="account-photo-editor" action={saveCrmContactAction}>
                  <input type="hidden" name="id" value={contactId} />
                  <input type="hidden" name="q" value={q} />
                  {kept([])}
                  <div className="account-photo-frame">
                    <span className="account-initials" aria-hidden="true">{initials(name)}</span>
                    {photo && !photoFailed ? <img className="account-photo" src={photo} alt="" onError={() => setPhotoFailed(true)} /> : null}
                    <button className="account-pencil" type="button" aria-label={photo ? "Replace image" : "Choose image"} onClick={() => file.current?.click()}>
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zm2.92 2.83H5v-.92l9.06-9.06.92.92L5.92 20.08zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" /></svg>
                    </button>
                    <input ref={file} name="image" type="file" accept="image/jpeg,image/png,image/webp,image/gif" aria-label="Contact image" onChange={() => { if (savePhoto.current) savePhoto.current.form?.requestSubmit(savePhoto.current); }} />
                  </div>
                  <button ref={savePhoto} type="submit" hidden>Save picture</button>
                  {photo ? <button className="account-remove" type="submit" name="removeImage" value="1">Remove image</button> : null}
                </form>
              ) : (
                <div className="account-photo-editor">
                  <div className="account-photo-frame">
                    <span className="account-initials" aria-hidden="true">{initials(name)}</span>
                    {photo && !photoFailed ? <img className="account-photo" src={photo} alt="" onError={() => setPhotoFailed(true)} /> : null}
                  </div>
                </div>
              )}
              <div className="crm-identity-text">
                <div className="crm-name-row">
                  <h2>{name}</h2>
                  {manage ? <TableIcon kind="edit" label="Edit name" onClick={() => show("name")} /> : null}
                </div>
                {fields.job_title ? <p>{fields.job_title}</p> : null}
                {fields.company ? <p>{fields.company}</p> : null}
                {contactId ? null : <p className="muted">Add an email to save this contact.</p>}
              </div>
            </div>
            <section className="crm-section">
              <div className="crm-section-head">
                <h3>Contact</h3>
                {manage ? <TableIcon kind="edit" label="Edit contact info" onClick={() => show("contact")} /> : null}
              </div>
              <dl className="crm-facts">
                {contactRows.map((row) => (
                  <div key={row.label}>
                    <dt>{row.label}</dt>
                    <dd>{row.value ? (row.href ? <a href={row.href}>{row.value}</a> : row.value) : "—"}</dd>
                  </div>
                ))}
              </dl>
            </section>
            {manage || address.length ? (
              <section className="crm-section">
                <div className="crm-section-head">
                  <h3>Address</h3>
                  {manage ? <TableIcon kind="edit" label="Edit address" onClick={() => show("address")} /> : null}
                </div>
                {address.length ? <p className="crm-address">{address.map((line) => <span key={line}>{line}</span>)}</p> : <p className="muted">No address yet.</p>}
              </section>
            ) : null}
            <section className="crm-section">
              <div className="crm-section-head">
                <h3>Assignment</h3>
                {manage ? <TableIcon kind="edit" label="Edit assignment" onClick={() => show("assignment")} /> : null}
              </div>
              <dl className="crm-facts">
                <div><dt>Organization</dt><dd>{organizationName}</dd></div>
                <div><dt>Owner</dt><dd>{ownerName}</dd></div>
                <div><dt>Team</dt><dd>{teamName}</dd></div>
                <div><dt>Send email</dt><dd>{placement.doNotEmail ? "No" : "Yes"}</dd></div>
                <div><dt>Sync in HubSpot</dt><dd>{placement.hubspotSync ? "Yes" : "No"}</dd></div>
              </dl>
            </section>
            <section className="crm-section">
              <div className="crm-section-head"><h3>Message</h3></div>
              {fields.message ? <p className="crm-message">{fields.message}</p> : <p className="muted">No message yet.</p>}
            </section>
            {custom.length && (manage || custom.some((item) => fields[item.property_key])) ? (
              <section className="crm-section">
                <div className="crm-section-head">
                  <h3>Custom</h3>
                  {manage ? <TableIcon kind="edit" label="Edit custom properties" onClick={() => show("custom")} /> : null}
                </div>
                <dl className="crm-facts">
                  {custom.filter((item) => manage || fields[item.property_key]).map((item) => (
                    <div key={item.property_key}>
                      <dt>{item.label}</dt>
                      <dd>{fields[item.property_key] || "—"}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ) : null}
          </article>
          {canDelete && contactId ? <CrmDelete id={contactId} q={q} name={name} /> : null}
          </>
        ) : (
          <article className="crm-card">
            <section className="crm-section is-first">
              <div className="crm-section-head">
                <h3>Lists</h3>
                {canLists && contactId ? <TableIcon kind="edit" label="Edit lists" onClick={() => show("lists")} /> : null}
              </div>
              {memberNames.length ? <ul className="crm-membership">{memberNames.map((item) => <li key={item}>{item}</li>)}</ul> : <p className="muted">{contactId ? "Not on a list." : "Add an email under Contact info before choosing a list."}</p>}
            </section>
            <section className="crm-section">
              <h3>Activity</h3>
              {activity.length ? (
                <ul className="crm-activity">
                  {activity.map((item, index) => (
                    <li key={`${item.created_at}-${index}`}>
                      <strong>{item.title}</strong>
                      {item.detail ? <span>{item.detail}</span> : null}
                      {item.href && item.kind === "visit" ? <span>{item.href}</span> : null}
                      {canEditMeetings && item.kind === "meeting" && item.id ? (
                        <form action={saveMeetingAction}>
                          <input type="hidden" name="id" value={contactId} />
                          <input type="hidden" name="activityId" value={item.id} />
                          <input type="hidden" name="q" value={q} />
                          <label htmlFor={`meeting-${item.id}`}>Meeting note</label>
                          <textarea id={`meeting-${item.id}`} name="detail" defaultValue={item.detail} rows={3} />
                          <button type="submit">Save meeting</button>
                        </form>
                      ) : null}
                      <time dateTime={item.created_at}>{when(item.created_at)}</time>
                    </li>
                  ))}
                </ul>
              ) : <p className="muted">No activity yet.</p>}
            </section>
          </article>
        )}
      </div>
      {open === "name" ? (
        <EditorDialog title="Name" dirty={dirty} onClose={close}>
          <form id="crm-edit-name" action={saveCrmContactAction} onInput={() => setDirty(true)}>
            <input type="hidden" name="id" value={contactId} />
            <input type="hidden" name="q" value={q} />
            {kept(NAME_KEYS)}
            <label htmlFor="crm-first_name">First name</label>
            <input id="crm-first_name" name="property:first_name" defaultValue={fields.first_name || ""} />
            <label htmlFor="crm-last_name">Last name</label>
            <input id="crm-last_name" name="property:last_name" defaultValue={fields.last_name || ""} />
            <label htmlFor="crm-job_title">Job title</label>
            <input id="crm-job_title" name="property:job_title" defaultValue={fields.job_title || ""} />
            <label htmlFor="crm-company">Company</label>
            <input id="crm-company" name="property:company" defaultValue={fields.company || ""} />
            {contactId ? null : <p className="muted">Add an email under Contact info before saving this.</p>}
          </form>
          <p className="actions">
            <button type="button" className="dialog-secondary" onClick={close}>Cancel</button>
            <button type="submit" className="dialog-primary" form="crm-edit-name" data-dialog-save disabled={!dirty || !contactId}>Save</button>
          </p>
        </EditorDialog>
      ) : null}
      {open === "contact" ? (
        <EditorDialog title="Contact info" dirty={dirty} onClose={close}>
          <form id="crm-edit-contact" action={saveCrmContactAction} onInput={() => setDirty(true)}>
            <input type="hidden" name="id" value={contactId} />
            <input type="hidden" name="q" value={q} />
            {kept(CONTACT_KEYS, true, false)}
            <label htmlFor="crm-email">Email</label>
            <input id="crm-email" name="email" type="email" required defaultValue={fields.email || ""} />
            <label htmlFor="crm-phone">Phone</label>
            <input id="crm-phone" name="property:phone" type="tel" defaultValue={fields.phone || ""} />
            <label htmlFor="crm-cell_phone">Cell phone</label>
            <input id="crm-cell_phone" name="property:cell_phone" type="tel" defaultValue={fields.cell_phone || ""} />
            <label htmlFor="crm-website">Website</label>
            <input id="crm-website" name="property:website" defaultValue={fields.website || ""} />
          </form>
          <p className="actions">
            <button type="button" className="dialog-secondary" onClick={close}>Cancel</button>
            <button type="submit" className="dialog-primary" form="crm-edit-contact" data-dialog-save disabled={!dirty}>{contactId ? "Save" : "Add contact"}</button>
          </p>
        </EditorDialog>
      ) : null}
      {open === "address" ? (
        <EditorDialog title="Address" dirty={dirty} onClose={close}>
          <form id="crm-edit-address" action={saveCrmContactAction} onInput={() => setDirty(true)}>
            <input type="hidden" name="id" value={contactId} />
            <input type="hidden" name="q" value={q} />
            {kept(ADDRESS_KEYS)}
            {ADDRESS_KEYS.map((key) => {
              const item = catalog.find((entry) => entry.property_key === key);
              return (
                <div key={key}>
                  <label htmlFor={`crm-${key}`}>{item?.label || key}</label>
                  <input id={`crm-${key}`} name={`property:${key}`} defaultValue={fields[key] || ""} />
                </div>
              );
            })}
            {contactId ? null : <p className="muted">Add an email under Contact info before saving this.</p>}
          </form>
          <p className="actions">
            <button type="button" className="dialog-secondary" onClick={close}>Cancel</button>
            <button type="submit" className="dialog-primary" form="crm-edit-address" data-dialog-save disabled={!dirty || !contactId}>Save</button>
          </p>
        </EditorDialog>
      ) : null}
      {open === "custom" ? (
        <EditorDialog title="Custom" dirty={dirty} onClose={close}>
          <form id="crm-edit-custom" action={saveCrmContactAction} onInput={() => setDirty(true)}>
            <input type="hidden" name="id" value={contactId} />
            <input type="hidden" name="q" value={q} />
            {kept(custom.map((item) => item.property_key))}
            {custom.map((item) => (
              <div key={item.property_key}>
                {item.field_type === "checkbox" ? (
                  <label className="editor-check" htmlFor={`crm-${item.property_key}`}>
                    <Field item={item} value={fields[item.property_key] || ""} />
                    {item.label}
                  </label>
                ) : (
                  <>
                    <label htmlFor={`crm-${item.property_key}`}>{item.label}</label>
                    <Field item={item} value={fields[item.property_key] || ""} />
                  </>
              )}
            </div>
            ))}
            {contactId ? null : <p className="muted">Add an email under Contact info before saving this.</p>}
          </form>
          <p className="actions">
            <button type="button" className="dialog-secondary" onClick={close}>Cancel</button>
            <button type="submit" className="dialog-primary" form="crm-edit-custom" data-dialog-save disabled={!dirty || !contactId}>Save</button>
          </p>
        </EditorDialog>
      ) : null}
      {open === "assignment" ? (
        <EditorDialog title="Assignment" dirty={dirty} onClose={close}>
          <form id="crm-edit-assignment" action={saveCrmContactAction} onInput={() => setDirty(true)}>
            <input type="hidden" name="id" value={contactId} />
            <input type="hidden" name="q" value={q} />
            {kept([], true, true, false)}
            {everyOrganization ? (
              <>
                <label htmlFor="crm-organization">Organization</label>
                <select id="crm-organization" name="organizationId" defaultValue={placement.organizationId}>
                  <option value="">This site</option>
                  {choices.organizations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </>
            ) : <input type="hidden" name="organizationId" value={placement.organizationId} />}
            <label htmlFor="crm-owner">Owner</label>
            <select id="crm-owner" name="ownerId" defaultValue={placement.ownerId}>
              <option value="">Unassigned</option>
              {choices.people.map((item) => <option key={item.id} value={item.id}>{item.name || item.email}</option>)}
            </select>
            <label htmlFor="crm-team">Team</label>
            <select id="crm-team" name="teamId" defaultValue={placement.teamId}>
              <option value="">No team</option>
              {choices.teams.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            <input type="hidden" name="assignment" value="1" />
            <label className="editor-check" htmlFor="crm-send-email">
              <input id="crm-send-email" type="checkbox" name="sendEmail" value="1" defaultChecked={!placement.doNotEmail} />
              Send email
            </label>
            <label className="editor-check" htmlFor="crm-hubspot-sync">
              <input id="crm-hubspot-sync" type="checkbox" name="hubspotSync" value="1" defaultChecked={placement.hubspotSync} />
              Sync in HubSpot
            </label>
          </form>
          <p className="actions">
            <button type="button" className="dialog-secondary" onClick={close}>Cancel</button>
            <button type="submit" className="dialog-primary" form="crm-edit-assignment" data-dialog-save disabled={!dirty || !contactId}>Save</button>
          </p>
        </EditorDialog>
      ) : null}
      {open === "lists" ? (
        <EditorDialog title="Lists" dirty={dirty} onClose={close}>
          <form id="crm-edit-lists" action={saveCrmContactAction} onInput={() => setDirty(true)}>
            <input type="hidden" name="id" value={contactId} />
            <input type="hidden" name="q" value={q} />
            <input type="hidden" name="tab" value="activity" />
            <input type="hidden" name="listsOnly" value="1" />
            {kept([], false)}
            {lists.map((item) => (
              <label key={item.id} className="editor-check">
                <input type="checkbox" name="list" value={item.id} defaultChecked={membership.includes(item.id)} />
                {item.name}
              </label>
            ))}
            <p className="muted">{lists.length ? "Check a list to add this contact. Clear a check to remove them." : "No lists yet. Add list on the Lists page creates one."}</p>
          </form>
          <p className="actions">
            <button type="button" className="dialog-secondary" onClick={close}>Cancel</button>
            <button type="submit" className="dialog-primary" form="crm-edit-lists" data-dialog-save disabled={!dirty}>Save</button>
          </p>
        </EditorDialog>
      ) : null}
    </>
  );
}
