import { HeadingHelp } from "@/components/HeadingHelp";
import { getSetting } from "@/lib/data/operations";
import { cacheAction } from "../actions";

export default async function CachePage() {
  const enabled = (await getSetting("public_cache")) === "on";
  return (
    <main>
      <HeadingHelp title="Cache" text="Only anonymous pages are stored. Signed-in pages are not." />
      <p>Public cache is {enabled ? "on" : "off"}. Signed-in responses are not stored in the shared public cache.</p>
      <form action={cacheAction} className="actions">
        <button name="enabled" value={enabled ? "0" : "1"} type="submit">{enabled ? "Turn cache off" : "Turn cache on"}</button>
        <button name="action" value="clear" className="secondary" type="submit">Clear cache</button>
      </form>
    </main>
  );
}
