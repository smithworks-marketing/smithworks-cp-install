import Link from "next/link";
import { enabledExtensionIds, extensionMenuAccess } from "@/lib/extension-state";
import { loadManifest } from "@/lib/data/manifest";
import { SECTIONS, visibleDestinations } from "@/lib/destinations";
import { requireStaff } from "@/lib/session";

export default async function AdminHome() {
  const { person, caps } = await requireStaff();
  const manifest = loadManifest();
  const items = visibleDestinations(caps, await enabledExtensionIds(), await extensionMenuAccess(person.id));
  const cards = SECTIONS.map((section) => {
    const links = items.filter((item) => item.group === section.group).map((item) => ({ href: item.href, label: item.label }));
    return { title: section.label, links };
  }).filter((card) => card.links.length);
  return (
    <main>
      <h1>Admin</h1>
      <p>Core {manifest.core}. Theme {manifest.theme.id} {manifest.theme.version}.</p>
      <div className="admin-cards">
        {cards.map((card) => (
          <section key={card.title} className="admin-card">
            <h2>{card.title}</h2>
            <ul>
              {card.links.map((link) => <li key={link.href}><Link href={link.href}>{link.label}</Link></li>)}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
