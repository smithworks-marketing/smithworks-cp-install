import { CrmAdd } from "@/components/CrmAdd";
import { CrmRecord } from "@/components/CrmRecord";
import { CrmSearch } from "@/components/CrmSearch";
import { HeadingHelp } from "@/components/HeadingHelp";
import { requireCrm } from "@/lib/crm-access";
import { accessAllows } from "@/lib/contact-scope";
import { crmCatalog, contactChoices, contactRecord, crmViewer, listCrmContacts, listCrmLists } from "@/lib/data/crm";

export default async function CrmPage({ searchParams }: { searchParams: Promise<{ id?: string; q?: string; new?: string; tab?: string; error?: string; saved?: string }> }) {
  const query = await searchParams;
  const { person } = await requireCrm("use");
  const viewer = await crmViewer(person.id);
  const q = query.q || "";
  const canCreate = viewer.full || (viewer.access.create && viewer.organizationIds.length > 0);
  const fresh = query.new === "1" && canCreate;
  const [catalog, contacts, lists, choices] = await Promise.all([crmCatalog(), listCrmContacts(viewer), listCrmLists(viewer), contactChoices()]);
  const record = query.id ? await contactRecord(query.id, viewer) : null;
  const placed = record ? { organizationId: record.organizationId, ownerId: record.ownerId, teamId: record.teamId } : null;
  const allowed = (action: "edit" | "delete" | "lists") => Boolean(placed) && (viewer.full || accessAllows(viewer.access, placed!, viewer.personId, viewer.organizationIds, viewer.teammateIds, action));
  const showForm = Boolean(record);
  return (
    <main className="crm-studio">
      <aside className="crm-list">
        <HeadingHelp title="Contacts" text="The list on the left matches as you type. The card shows the contact. A pencil opens that part for editing. Activity is a separate tab, and lists are at the top of that tab." />
        <CrmSearch
          contacts={contacts.map((item) => ({ id: item.id, email: item.email, name: item.name, company: item.company, city: item.city, jobTitle: item.jobTitle, lists: item.lists }))}
          selectedId={record?.id || ""}
          query={q}
        />
        {canCreate ? <CrmAdd q={q} startOpen={fresh} error={fresh ? query.error || "" : ""} organizations={viewer.full ? undefined : choices.organizations.filter((item) => viewer.organizationIds.includes(item.id))} /> : null}
      </aside>
      <section className="crm-record" aria-label="Contact record">
        {query.error && !fresh ? <p className="error">{query.error}</p> : null}
        {query.saved ? <p className="crm-saved">Saved.</p> : null}
        {showForm ? (
          <CrmRecord
            catalog={catalog.map((item) => ({ property_key: item.property_key, label: item.label, field_type: item.field_type, options: item.options }))}
            fields={record?.fields || {}}
            lists={lists.map((item) => ({ id: item.id, name: item.name }))}
            membership={record?.lists || []}
            activity={record?.activity || []}
            manage={allowed("edit")}
            canDelete={allowed("delete")}
            canLists={allowed("lists")}
            canEditMeetings={viewer.full}
            everyOrganization={viewer.full}
            contactId={record?.id || ""}
            q={q}
            tab={query.tab || ""}
            placement={{ organizationId: record?.organizationId || "", ownerId: record?.ownerId || "", teamId: record?.teamId || "", doNotEmail: Boolean(record?.doNotEmail), hubspotSync: record?.hubspotSync !== false }}
            choices={choices}
          />
        ) : <p className="muted crm-empty">{canCreate ? "Select a contact, or add one." : "Select a contact."}</p>}
      </section>
    </main>
  );
}
