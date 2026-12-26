import Link from "next/link";
import { disconnectHubspotAction, rescanHubspotFieldsAction, saveHubspotConnectionAction, saveHubspotMapAction, syncHubspotAction } from "./actions";
import { HubspotAudience } from "./audience";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { DirtyForm, DirtySubmit } from "@/components/DirtyForm";
import { query } from "@/lib/data/db";
import { hubspotFieldChoices, hubspotMap, hubspotView } from "@/lib/data/hubspot";
import { listProperties } from "@/lib/data/operations";
import { BUILTIN_HUBSPOT } from "@/lib/hubspot";
import { hubspotCompanyKey } from "@/lib/hubspot-access";

export async function HubspotConnection({ companyId, personId }: { companyId: string; personId: string }) {
  const key = hubspotCompanyKey(companyId);
  const [view, map, fields, properties, lists, people] = await Promise.all([
    hubspotView(companyId),
    hubspotMap(companyId),
    hubspotFieldChoices(companyId),
    listProperties(),
    companyId
      ? query<Array<{ id: string; name: string }>>("SELECT id, name FROM contact_lists WHERE organization_id = ? ORDER BY name", [companyId])
      : query<Array<{ id: string; name: string }>>("SELECT id, name FROM contact_lists WHERE organization_id = '' ORDER BY name"),
    companyId
      ? query<Array<{ id: string; name: string; email: string }>>(
        `SELECT p.id, p.name, p.email FROM people p
         JOIN memberships m ON m.person_id = p.id
         WHERE m.company_id = ? AND m.status = 'active' AND p.status = 'active'
         ORDER BY p.name, p.email`,
        [companyId],
      )
      : query<Array<{ id: string; name: string; email: string }>>("SELECT id, name, email FROM people WHERE status = 'active' ORDER BY name, email"),
  ]);
  const builtin = new Set(BUILTIN_HUBSPOT.map((item) => item.key));
  const extras = properties.filter((item) => !item.archived && item.property_key !== "picture" && item.property_key !== "address_2" && !builtin.has(item.property_key));
  const saved = new Map(map.map((item) => [item.key, item.hubspot]));
  const ownerName = people.find((person) => person.id === view.ownerPersonId);
  const canConnect = !view.ownerPersonId || view.ownerPersonId === personId;
  return (
    <>
      <section className="panel">
        <h2>Connection</h2>
        <p>{view.connected ? `Connected${view.portalId ? ` to portal ${view.portalId}` : ""}.` : "Not connected."}</p>
        {view.ownerPersonId ? <p>Owner: {ownerName?.name || ownerName?.email || "The connection owner"}.</p> : <p>The first person to connect becomes the owner.</p>}
        {view.syncNote ? <p>{view.syncNote}</p> : null}
        <p className="actions">
          {canConnect ? <Link className="button" href={`/admin/hubspot/connect?company=${key}`}>{view.connected ? "Reconnect" : "Connect"}</Link> : <span>The owner connects this portal.</span>}
          {view.connected ? <ConfirmSubmit action={disconnectHubspotAction} id={key} label="Disconnect" question="Disconnect HubSpot? The sync stops until the owner connects again." danger /> : null}
        </p>
      </section>
      <DirtyForm action={saveHubspotConnectionAction} className="panel">
        <input type="hidden" name="company" value={key} />
        <label htmlFor={`hubspot-owner-${key}`}>Owner</label>
        <select id={`hubspot-owner-${key}`} name="ownerId" defaultValue={view.ownerPersonId}>
          <option value="">No owner yet</option>
          {people.map((person) => <option key={person.id} value={person.id}>{person.name || person.email}</option>)}
        </select>
        <p className="muted">Naming a new owner disconnects HubSpot. That person connects the same portal again.</p>
        <HubspotAudience fieldId={`hubspot-audience-${key}`} audience={view.audience} lists={lists} chosen={view.listIds} />
        <label className="editor-check" htmlFor={`hubspot-stage-${key}`}>
          <input id={`hubspot-stage-${key}`} type="checkbox" name="stageGate" value="1" defaultChecked={view.stageGate} />
          Also require a deal stage
        </label>
        <label htmlFor={`hubspot-stage-label-${key}`}>Stage</label>
        <input id={`hubspot-stage-label-${key}`} name="stageLabel" defaultValue={view.stageLabel} />
        <p className="muted">The stage is saved. It starts when the deals board exists. Until then, the contact choice above is the audience.</p>
        <label htmlFor={`hubspot-direction-${key}`}>Direction</label>
        <select id={`hubspot-direction-${key}`} name="direction" defaultValue={view.direction}>
          <option value="site">This site to HubSpot</option>
          <option value="hubspot">HubSpot to this site</option>
          <option value="both">Both ways</option>
        </select>
        <label htmlFor={`hubspot-conflict-${key}`}>When both change</label>
        <select id={`hubspot-conflict-${key}`} name="conflict" defaultValue={view.conflict}>
          <option value="site">This site wins</option>
          <option value="hubspot">HubSpot wins</option>
        </select>
        <label htmlFor={`hubspot-delete-here-${key}`}>Deleted here</label>
        <select id={`hubspot-delete-here-${key}`} name="deleteHere" defaultValue={view.deleteHere}>
          <option value="stop">Leave it in HubSpot</option>
          <option value="delete">Delete it in HubSpot</option>
        </select>
        <label htmlFor={`hubspot-delete-there-${key}`}>Deleted in HubSpot</label>
        <select id={`hubspot-delete-there-${key}`} name="deleteThere" defaultValue={view.deleteThere}>
          <option value="stop">Leave it here and turn Sync in HubSpot off</option>
          <option value="delete">Delete it here</option>
        </select>
        <DirtySubmit />
      </DirtyForm>
      <section className="panel">
        <div className="hubspot-map-head">
          <h2>Property mapping</h2>
          <form action={rescanHubspotFieldsAction}>
            <input type="hidden" name="company" value={key} />
            <button type="submit" className="secondary" disabled={!view.connected}>Rescan HubSpot fields</button>
          </form>
        </div>
        <p className="muted">The menu lists HubSpot fields that can take a value. Built-in contact fields, picture, and the marketing-contact flag are left out. Not synced keeps that field on this site. Message is added to the end of the HubSpot field.</p>
        {fields.failed ? <p className="error">HubSpot fields could not be read. Rescan to try again.</p> : null}
        {!view.connected ? <p className="muted">Connect HubSpot to load its fields.</p> : null}
        <form action={saveHubspotMapAction}>
          <input type="hidden" name="company" value={key} />
          {extras.length ? extras.map((item) => {
            const current = saved.get(item.property_key) || "";
            const options = fields.fields.some((field) => field.name === current) || !current ? fields.fields : [{ name: current, label: current }, ...fields.fields];
            return (
              <div key={item.property_key} className="hubspot-map">
                <input type="hidden" name="propertyKey" value={item.property_key} />
                <label htmlFor={`hubspot-map-${item.property_key}`}>{item.label}</label>
                <select id={`hubspot-map-${item.property_key}`} name="hubspotProperty" defaultValue={current}>
                  <option value="">Not synced</option>
                  {options.map((field) => <option key={field.name} value={field.name}>{field.label}</option>)}
                </select>
                {item.property_key === "message" ? <p className="muted">New text is added to the end of the chosen HubSpot field.</p> : null}
              </div>
            );
          }) : <p>Every other property is left out of the sync.</p>}
          <p className="actions"><button type="submit">Save mapping</button></p>
        </form>
      </section>
      <form action={syncHubspotAction}>
        <input type="hidden" name="company" value={key} />
        <button type="submit">Sync now</button>
      </form>
    </>
  );
}
