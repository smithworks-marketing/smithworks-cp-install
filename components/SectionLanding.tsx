import Link from "next/link";
import { enabledExtensionIds, extensionMenuAccess } from "@/lib/extension-state";
import { SECTIONS, visibleDestinations } from "@/lib/destinations";
import { requireStaff } from "@/lib/session";

export async function SectionLanding({ group }: { group: string }) {
  const section = SECTIONS.find((item) => item.group === group);
  if (!section) return null;
  const { person, caps } = await requireStaff();
  const links = visibleDestinations(caps, await enabledExtensionIds(), await extensionMenuAccess(person.id)).filter((item) => item.group === group).map((item) => ({ href: item.href, label: item.label, summary: item.summary }));
  return (
    <main>
      <h1>{section.label}</h1>
      <ul className="section-links">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href}>{link.label}</Link>
            <p>{link.summary}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
