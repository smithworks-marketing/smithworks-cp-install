import Link from "next/link";
import { helpAction } from "@/app/shell-actions";
import { OpenHelpButton } from "@/components/OpenHelpButton";
import { getSetting, highestRoleRank } from "@/lib/data/operations";
import { canOpenHelp } from "@/lib/extension-access";
import { loadExtensionAccess } from "@/lib/extension-state";
import { requireStaff } from "@/lib/session";

export default async function HelpPage() {
  const { person, caps } = await requireStaff();
  const helpOn = (await getSetting(`help:${person.id}`)) !== "off";
  const showGetHelp = canOpenHelp(await highestRoleRank(person.id), await loadExtensionAccess());
  return (
    <main>
      <h1>Help</h1>
      <ul className="section-links">
        {caps.has("documentation.read") ? (
          <li>
            <Link href="/admin/docs">Documentation</Link>
            <p>The operator manual for this install, with a text copy an agent can read.</p>
          </li>
        ) : null}
        <li>
          <form action={helpAction}>
            <button type="submit">{helpOn ? "Hide tool tips" : "Show tool tips"}</button>
          </form>
          <p>{helpOn ? "Tool tips are showing. Hide them." : "Tool tips are hidden. Show them."}</p>
        </li>
        {showGetHelp ? (
          <li>
            <OpenHelpButton>Get help</OpenHelpButton>
            <p>Send Smithworks a note from this page.</p>
          </li>
        ) : null}
      </ul>
    </main>
  );
}
