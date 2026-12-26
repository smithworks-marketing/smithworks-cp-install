export function AccountTabs({ current, keys }: { current: "settings" | "keys" | "preferences"; keys: boolean }) {
  return (
    <div className="page-subtabs" role="tablist" aria-label="Account">
      <a role="tab" aria-current={current === "settings" ? "page" : undefined} href="/account">User Settings</a>
      {keys ? <a role="tab" aria-current={current === "keys" ? "page" : undefined} href="/account?tab=keys">API Keys</a> : null}
      <a role="tab" aria-current={current === "preferences" ? "page" : undefined} href="/account?tab=preferences">Preferences</a>
    </div>
  );
}
