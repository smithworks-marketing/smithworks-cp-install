import { HeadingHelp } from "@/components/HeadingHelp";
import { KeysIndex, type KeyRow } from "@/components/KeysIndex";
import { API_KEY_CHOICES, keyStillOpen, readApiKeyBlocked, readApiKeyRoles } from "@/lib/api-access";
import { getSetting, listApiKeys, listBlockedApiPeople } from "@/lib/data/operations";
import { nowIso } from "@/lib/data/ids";
import { roleLabel } from "@/lib/data/permissions";
import { enabledExtensionIds } from "@/lib/extension-state";
import { requireStaff } from "@/lib/session";
import { saveApiKeyRolesAction } from "../actions";

export default async function KeysPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { caps } = await requireStaff();
  const { error = "" } = await searchParams;
  const allowed = new Set(readApiKeyRoles(await getSetting("api_key_roles")));
  const blockedIds = new Set(readApiKeyBlocked(await getSetting("api_key_blocked")));
  const now = nowIso();
  const keys: KeyRow[] = (await listApiKeys()).map((key) => {
    const staff = key.role === "staff";
    const open = keyStillOpen({ expiresAt: key.expires_at, neverRotate: Number(key.never_rotate) === 1, staff, now });
    const blocked = Boolean(key.person_id && blockedIds.has(key.person_id));
    const expires = key.revoked_at ? "Revoked" : blocked ? "Blocked" : !open ? "Expired" : Number(key.never_rotate) === 1 && staff ? "Does not expire" : key.expires_at.slice(0, 10);
    const expiresSort = key.revoked_at ? "0" : blocked ? "1" : !open ? `2${key.expires_at}` : Number(key.never_rotate) === 1 && staff ? "4" : `3${key.expires_at}`;
    return {
      id: key.id,
      name: key.name,
      person: key.person_name || "—",
      personId: key.person_id || "",
      role: key.person_id ? roleLabel(key.role) || "—" : key.scopes,
      expires,
      expiresSort,
      revoked: Boolean(key.revoked_at),
    };
  });
  const apiOn = (await enabledExtensionIds()).has("management-api");
  return (
    <main>
      <HeadingHelp title="API keys" text="Choose which roles can create a key. Staff can always create one. Click a heading to sort. Revoke stops that key. Block stops every key for that person, and they cannot create another until the block is removed on the Blocked tab." />
      {apiOn ? null : <p>The Management API is off. These roles are saved, and keys stay unused until it is on.</p>}
      {caps.has("install.settings") ? (
        <form action={saveApiKeyRolesAction} className="panel">
          <fieldset>
            <legend>Roles that can have a key</legend>
            <p>Staff can always have a key.</p>
            {API_KEY_CHOICES.map((role) => (
              <label key={role} htmlFor={`api-role-${role}`}>
                <input id={`api-role-${role}`} type="checkbox" name="role" value={role} defaultChecked={allowed.has(role)} />
                {roleLabel(role)}
              </label>
            ))}
          </fieldset>
          <p className="actions"><button type="submit">Save</button></p>
        </form>
      ) : null}
      <KeysIndex keys={keys} blocked={await listBlockedApiPeople()} canManage={caps.has("install.settings")} error={error} />
    </main>
  );
}
