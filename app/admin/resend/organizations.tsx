import { ConfirmResendButton } from "./remove-key";
import { pauseOrganizationDomainAction, removeOrganizationDomainAction, removeOrganizationPaidAction } from "./organization-actions";
import { loadResendConfig, resendBearer, resendDomainList } from "@/lib/data/resend";
import { listOrganizationSending } from "@/lib/data/ops/sending";
import { domainOnResend, sendingStanding } from "@/lib/organization-sending";

export async function OrganizationSendingList() {
  const rows = await listOrganizationSending();
  const site = await loadResendConfig();
  let remote: Array<{ id: string; name: string }> | null = null;
  let note = "";
  try {
    remote = await resendDomainList(await resendBearer(site));
  } catch (error) {
    note = error instanceof Error ? error.message : "Resend could not be checked.";
  }
  return (
    <section className="panel">
      <p>Not started has no domain. DNS waiting has a domain that is not verified. Paused keeps the domain on Resend and stops this site from using it. Connected is verified. On Resend means the domain is still on this site's Resend account.</p>
      <p>Pause and the trash icon leave when the domain is removed. The money icon turns Paid off and pauses the domain. It leaves when Paid is off. Paid is turned on from the organization.</p>
      {note ? <p className="error">{note}</p> : null}
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Organization</th>
              <th>Paid</th>
              <th>Sending</th>
              <th>Domain</th>
              <th>From</th>
              <th>On Resend</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const standing = sendingStanding(row);
              const present = domainOnResend(row, remote);
              const siteDomain = Boolean(site.domain && row.domain === site.domain) || Boolean(site.domainId && row.domainId && row.domainId === site.domainId);
              const hasDomain = !siteDomain && (Boolean(row.domain) || Boolean(row.domainId));
              return (
                <tr key={row.companyId}>
                  <td>{row.name}</td>
                  <td>{row.paid ? "Yes" : "No"}</td>
                  <td>{standing}</td>
                  <td>{row.domain || "—"}</td>
                  <td>{row.fromEmail || "—"}</td>
                  <td>{present}</td>
                  <td>
                    <form className="row-actions">
                      <input type="hidden" name="companyId" value={row.companyId} />
                      <input type="hidden" name="paused" value={row.paused ? "0" : "1"} />
                      {siteDomain ? <span>Site mail</span> : null}
                      {hasDomain ? (
                        <ConfirmResendButton
                          action={pauseOrganizationDomainAction}
                          icon={row.paused ? "play" : "pause"}
                          label={row.paused ? "Resume" : "Pause"}
                          question={row.paused ? "Resume this domain? This site can use it on Resend again. The domain stays where it is." : "Pause this domain? It stays on Resend, and this site will not use it until you resume."}
                        />
                      ) : null}
                      {hasDomain ? (
                        <ConfirmResendButton
                          action={removeOrganizationDomainAction}
                          icon="trash"
                          label="Remove"
                          confirmLabel="Remove domain"
                          question="Remove this domain from Resend and clear it here? Paid stays as it is."
                          danger
                        />
                      ) : null}
                      {row.paid ? (
                        <ConfirmResendButton
                          action={removeOrganizationPaidAction}
                          icon="paid"
                          label="Remove paid"
                          confirmLabel="Remove paid"
                          question="Turn Paid off and pause this domain? The domain stays on Resend. Paid is turned on from the organization."
                        />
                      ) : null}
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
