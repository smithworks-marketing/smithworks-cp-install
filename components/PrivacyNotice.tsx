import { currentPrivacy } from "@/lib/data/privacy";
import { privacyReturnPath } from "@/lib/privacy";

export async function PrivacyNotice() {
  let privacy: Awaited<ReturnType<typeof currentPrivacy>> | null = null;
  try {
    privacy = await currentPrivacy();
  } catch {
    return null;
  }
  if (!privacy.open) return null;
  const back = privacyReturnPath(`${privacy.pathname}${privacy.search || ""}`);
  const selected = privacy.selection;
  const stance = privacy.settings.stance === "choice"
    ? "Optional cookies and scripts stay off until you accept them."
    : "Using the site accepts optional cookies and scripts. Use only necessary turns those off.";
  return (
    <aside className="privacy-notice" aria-labelledby="privacy-title">
      <h2 id="privacy-title">{privacy.settings.heading}</h2>
      <p>{privacy.settings.message}</p>
      <p>{stance} Marketing covers a request not to sell or share.</p>
      {privacy.gpc ? <p>Your browser asks not to sell or share. Marketing stays off unless you turn it on below.</p> : null}
      <p>Necessary cookies stay on. They keep you signed in and remember this choice.</p>
      {privacy.settings.policyUrl || privacy.settings.requestUrl ? (
        <p className="privacy-links">
          {privacy.settings.policyUrl ? <a href={privacy.settings.policyUrl}>Privacy policy</a> : null}
          {privacy.settings.requestUrl ? <a href={privacy.settings.requestUrl}>Ask for a copy, a correction, or deletion</a> : null}
        </p>
      ) : null}
      <form method="post" action="/privacy/choice">
        <input type="hidden" name="return" value={back} />
        <details>
          <summary>Choose cookies and scripts</summary>
          <label><input type="checkbox" name="preferences" defaultChecked={selected.preferences} /> Preferences. Remembers a closed announcement.</label>
          <label><input type="checkbox" name="analytics" defaultChecked={selected.analytics} /> Analytics. Measures how the site is used.</label>
          <label><input type="checkbox" name="marketing" defaultChecked={selected.marketing} /> Marketing. Advertising, sale, or sharing.</label>
          <button type="submit" name="choice" value="custom">Save choices</button>
        </details>
        <p className="privacy-actions">
          <button type="submit" name="choice" value="accept">Accept</button>
          <button type="submit" name="choice" value="necessary" className="secondary">Use only necessary</button>
        </p>
      </form>
    </aside>
  );
}
