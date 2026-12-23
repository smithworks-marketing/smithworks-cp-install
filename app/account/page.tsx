import { redirect } from "next/navigation";
import { accountKeyAction, saveAccountSubscriptionsAction, saveMeetingLinkAction } from "./actions";
import { AccountEditor } from "@/components/AccountEditor";
import { AccountTabs } from "@/components/AccountTabs";
import { AppChrome } from "@/components/AppChrome";
import { HeadingHelp } from "@/components/HeadingHelp";
import { HideExpiredKeys } from "@/components/HideExpiredKeys";
import { KeyCreated } from "@/components/KeyCreated";
import { KeyScopes } from "@/components/KeyScopes";
import { expiredKeysHidden, keyRowHidden, keyStillOpen, readApiKeyBlocked, readApiKeyRoles, roleMayHoldKey, roleScopes } from "@/lib/api-access";
import { query as dbQuery } from "@/lib/data/db";
import { getSetting, listPersonApiKeys, personRoleKeys } from "@/lib/data/operations";
import { nowIso } from "@/lib/data/ids";
import { highestRoleKey } from "@/lib/data/permissions";
import { enabledExtensionIds } from "@/lib/extension-state";
import { meetingLinkVisible } from "@/lib/sales";
import { getPersonProfile } from "@/lib/person-profile";
import { ensureEmailSubscriptions, listSubscriptions, optedOutIds } from "@/lib/data/subscriptions";
import { currentPerson } from "@/lib/session";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ saved?: string; reset?: string; error?: string; key?: string; tab?: string }> }) {
  const person = await currentPerson();
  if (!person) redirect("/login?returnTo=/account");
  const profile = await getPersonProfile(person.id);
  const meeting = await dbQuery<Array<{ meeting_url: string }>>("SELECT meeting_url FROM people WHERE id = ? LIMIT 1", [person.id]);
  if (!profile) redirect("/login?returnTo=/account");
  const query = await searchParams;
  const notice = query.saved ? "Saved." : query.reset === "sent" ? "A reset link is on its way to your email." : "";
  const role = highestRoleKey(await personRoleKeys(person.id));
  const allowed = readApiKeyRoles(await getSetting("api_key_roles"));
  const roleAllowed = roleMayHoldKey(role, allowed);
  const blocked = readApiKeyBlocked(await getSetting("api_key_blocked")).includes(person.id);
  const enabled = await enabledExtensionIds();
  const apiOn = enabled.has("management-api");
  const salesOn = meetingLinkVisible(enabled);
  const mayHold = roleAllowed && apiOn && !blocked;
  const keys = await listPersonApiKeys(person.id);
  const now = nowIso();
  const staff = role === "staff";
  const scopes = roleScopes(role);
  const hideExpired = expiredKeysHidden(await getSetting(`keys_hide_expired:${person.id}`));
  const showKeys = roleAllowed || blocked || keys.length > 0;
  const preferencesTab = query.tab === "preferences";
  const keysTab = showKeys && !preferencesTab && (query.tab === "keys" || Boolean(query.key));
  return (
    <AppChrome>
      <div className="wrap admin-theme" id="content">
      <main>
        <HeadingHelp title="Account" text={preferencesTab ? "A subscription starts on. Mail the site has to send stays on, and the box cannot be cleared." : keysTab ? "A key expires after 30 days." : "A new email is saved only when both email fields match. The public name can stand in for the name on an author block."} />
        <AccountTabs current={preferencesTab ? "preferences" : keysTab ? "keys" : "settings"} keys={showKeys} />
        {preferencesTab ? <AccountSubscriptions email={person.email} saved={query.saved === "1"} error={query.error || ""} /> : keysTab ? (
          <section className="account-keys">
            {query.error ? <p className="error">{query.error}</p> : null}
            {query.key ? <KeyCreated token={query.key} scopes={scopes} /> : null}
            {mayHold ? (
              <form action={accountKeyAction} className="panel">
                <label htmlFor="key-name">Name</label>
                <input id="key-name" name="name" required />
                {staff ? (
                  <label htmlFor="key-never">
                    <input id="key-never" type="checkbox" name="neverRotate" />
                    This key does not expire
                  </label>
                ) : <p>This key expires in 30 days.</p>}
                <p className="actions"><button type="submit">Create key</button></p>
              </form>
            ) : <p>{blocked ? "This account cannot have an API key." : roleAllowed ? "The Management API is off." : "This role cannot have an API key."}</p>}
            {keys.length ? (
              <>
              <HideExpiredKeys hide={hideExpired} />
              <div className="table-scroll"><table className="data-table">
                <thead><tr><th>Name</th><th>Expires</th><th></th></tr></thead>
                <tbody>
                  {keys.flatMap((key) => {
                    const open = !key.revoked_at && keyStillOpen({ expiresAt: key.expires_at, neverRotate: Number(key.never_rotate) === 1, staff, now });
                    const expiry = key.revoked_at ? "Revoked" : !open ? "Expired" : Number(key.never_rotate) === 1 && staff ? "Does not expire" : key.expires_at.slice(0, 10);
                    if (keyRowHidden(expiry, hideExpired)) return [];
                    return (
                      <tr key={key.id}>
                        <td>{key.name}</td>
                        <td>{expiry}</td>
                        <td>
                          <div className="key-row-actions">
                            <KeyScopes name={key.name} scopes={scopes} />
                            {key.revoked_at ? null : (
                              <form action={accountKeyAction}>
                                <input type="hidden" name="id" value={key.id} />
                                <input type="hidden" name="intent" value="revoke" />
                                <button className="secondary" type="submit">Revoke</button>
                              </form>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table></div>
              </>
            ) : null}
          </section>
        ) : (
        <>
        {salesOn ? (
        <form action={saveMeetingLinkAction} className="panel">
          <label htmlFor="meeting-url">Meeting link</label>
          <input id="meeting-url" name="meetingUrl" type="url" defaultValue={meeting[0]?.meeting_url || ""} placeholder="https://" />
          <p className="muted">One HubSpot meetings link or one Calendly link. A HubSpot booking is added to the contact when that organization is connected. A Calendly booking is stored here and is not detected yet.</p>
          <p className="actions"><button type="submit">Save meeting link</button></p>
        </form>
        ) : null}
        <AccountEditor
          email={profile.email}
          firstName={profile.firstName}
          lastName={profile.lastName}
          publicName={profile.publicName}
          showPublicName={profile.showPublicName}
          imageId={profile.imageId}
          bio={profile.bio}
          notice={notice}
          error={query.error || ""}
        />
        </>
        )}
      </main>
      </div>
    </AppChrome>
  );
}

async function AccountSubscriptions({ email, saved, error }: { email: string; saved: boolean; error: string }) {
  await ensureEmailSubscriptions();
  const [subscriptions, off] = await Promise.all([listSubscriptions(), optedOutIds(email)]);
  return (
    <form action={saveAccountSubscriptionsAction} className="panel account-preferences">
      <h2>Subscriptions</h2>
      {saved ? <p>Saved.</p> : null}
      {error ? <p className="error">{error}</p> : null}
      {subscriptions.length ? subscriptions.map((item) => (
        <label key={item.id} className="editor-check">
          <input type="checkbox" name="subscription" value={item.id} defaultChecked={!off.has(item.id)} disabled={item.required} />
          {item.required ? "Notifications (required)" : item.name}
        </label>
      )) : <p className="muted">No email subscriptions yet.</p>}
      <p className="actions"><button type="submit">Save</button></p>
    </form>
  );
}
