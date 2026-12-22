import { DirtyForm, DirtySubmit } from "@/components/DirtyForm";
import { HeadingHelp } from "@/components/HeadingHelp";
import { organizationDnsAction, saveSendingPaidAction } from "./actions";
import { organizationSending, sendingAccess } from "@/lib/data/ops/sending";
import { DMARC_VALUE, dmarcHost, dmarcPresent, sendingOpen } from "@/lib/organization-sending";
import { requireStaff } from "@/lib/session";

export default async function OrganizationSendingPage({ searchParams }: { searchParams: Promise<{ id?: string; error?: string; saved?: string }> }) {
  const query = await searchParams;
  const { person } = await requireStaff();
  const access = await sendingAccess(person.id);
  const selected = access.organizations.find((item) => item.id === query.id) || access.organizations[0] || null;
  const sending = selected ? await organizationSending(selected.id) : null;
  const open = sending ? sendingOpen({ staff: access.staff, paid: sending.paid }) : false;
  const dmarcReady = sending?.domain ? await dmarcPresent(sending.domain) : false;
  return (
    <main>
      <HeadingHelp title="Email sending" text="A paid organization sets the domain its mail comes from. Staff can set that up before the organization is paid. The site's own mail stays on the site domain." />
      {query.error ? <p className="error">{query.error}</p> : null}
      {query.saved ? <p>Saved.</p> : null}
      {access.organizations.length > 1 ? (
        <form method="get" className="panel">
          <label htmlFor="sending-org">Organization</label>
          <select id="sending-org" name="id" defaultValue={selected?.id || ""}>
            {access.organizations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <p className="actions"><button type="submit">Open</button></p>
        </form>
      ) : null}
      {!selected || !sending ? <p className="muted">{access.staff ? "No organization is available for email sending." : "You can set up email sending for an organization where you are a Company Administrator."}</p> : (
        <>
          <h2>{selected.name}</h2>
          {access.staff ? (
            <DirtyForm action={saveSendingPaidAction} className="panel">
              <input type="hidden" name="companyId" value={selected.id} />
              <label className="editor-check" htmlFor="sending-paid">
                <input id="sending-paid" type="checkbox" name="paid" value="1" defaultChecked={sending.paid} />
                Paid
              </label>
              <p className="muted">Paid starts off. When it is on, a Company Administrator of this organization can set up the domain. Staff can set it up either way.</p>
              <DirtySubmit />
            </DirtyForm>
          ) : sending.paid ? <p>This organization is paid. You can set up the domain it sends from.</p> : <p>Email sending is off until this organization is paid. Staff can set the domain up before then.</p>}
          {open ? (
            <form action={organizationDnsAction} className="panel">
              <input type="hidden" name="companyId" value={selected.id} />
              <ol className="sending-steps">
                <li>Enter the domain, the from name, and the from address. The address has to be a mailbox on that domain. A subdomain such as mail.example.com is the better sending domain.</li>
                <li>Get DNS records. Add every record where this domain's DNS is managed. Copy them exactly.</li>
                <li>Check DNS. Mail can send when that check says the domain is verified.</li>
                <li>Add the DMARC record if the domain does not already have one. Mail can send before that record is in place. It tells inboxes to watch for fake mail from this domain, and it does not block anything.</li>
              </ol>
              <label htmlFor="sending-domain">Domain</label>
              <input id="sending-domain" name="domain" defaultValue={sending.domain} required />
              <label htmlFor="sending-from-name">From name</label>
              <input id="sending-from-name" name="fromName" defaultValue={sending.fromName} required />
              <label htmlFor="sending-from-email">From address</label>
              <input id="sending-from-email" name="fromEmail" type="email" defaultValue={sending.fromEmail} required />
              {sending.checkNote ? <p>{sending.checkNote}</p> : null}
              {sending.paused ? <p>Sending is paused. The domain stays where it is, and this site will not use it until it is resumed.</p> : null}
              {sending.domainStatus === "verified" && !sending.paused ? <p>This domain is verified. Mail from this organization can send.</p> : null}
              {sending.records.length ? (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead><tr><th>Type</th><th>Name</th><th>Value</th><th>Status</th></tr></thead>
                    <tbody>
                      {sending.records.map((record) => (
                        <tr key={`${record.type}-${record.name}-${record.value}`}>
                          <td>{record.type}</td>
                          <td>{record.name}</td>
                          <td>{record.value}</td>
                          <td>{record.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
              {sending.domain ? (
                dmarcReady ? <p>This domain already has a DMARC record. Leave it as it is.</p> : (
                  <>
                    <p>Add this DMARC record if it is not already there. Sending does not wait for it.</p>
                    <div className="table-scroll">
                      <table className="data-table">
                        <thead><tr><th>Type</th><th>Name</th><th>Value</th></tr></thead>
                        <tbody>
                          <tr>
                            <td>TXT</td>
                            <td>{dmarcHost(sending.domain)}</td>
                            <td>{DMARC_VALUE}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </>
                )
              ) : null}
              <p className="actions">
                <button type="submit" name="intent" value="records" disabled={sending.paused}>Get DNS records</button>
                <button type="submit" name="intent" value="check" disabled={sending.paused || !sending.domainId}>Check DNS</button>
                <button type="submit" name="intent" value="test" disabled={sending.paused || sending.domainStatus !== "verified"}>Send test</button>
              </p>
              <p className="muted">Check DNS is available after the records load. Send test sends one message to you after the domain is verified.</p>
            </form>
          ) : null}
        </>
      )}
    </main>
  );
}
