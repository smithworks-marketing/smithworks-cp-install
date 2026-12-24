import { ExtensionsIndex } from "@/components/ExtensionsIndex";
import { HeadingHelp } from "@/components/HeadingHelp";
import { currentEnabledExtensionIds, installedExtensionIds } from "@/lib/extension-state";
import { extensionHasUpdate } from "@/lib/status";
import { loadStatus } from "@/lib/status-store";
import { EXTENSIONS, disableBlock } from "@/lib/extensions";
import { requireStaff } from "@/lib/session";

export default async function ExtensionsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; category?: string }> }) {
  await requireStaff();
  const { q = "", status: requested = "any", category: requestedCategory = "any" } = await searchParams;
  const query = q.trim().toLowerCase();
  const status = requested === "on" || requested === "off" || requested === "update" ? requested : "any";
  const category = requestedCategory === "provided" || requestedCategory === "custom" ? requestedCategory : "any";
  const enabled = await currentEnabledExtensionIds();
  const installed = await installedExtensionIds();
  const updates = await loadStatus().catch(() => null);
  const rows = EXTENSIONS.filter((extension) => (installed.has(extension.id) || extension.required) && (!query || `${extension.name} ${extension.summary}`.toLowerCase().includes(query))).map((extension) => {
    const on = extension.required || enabled.has(extension.id);
    const block = disableBlock(extension.id, enabled);
    const update = extensionHasUpdate(updates?.rows || [], extension.id);
    return {
      id: extension.id,
      name: extension.name,
      summary: extension.summary,
      status: update ? "Update available" : on ? "On" : "Off",
      requiredBy: extension.required ? "Core" : block?.reason === "dependency" ? block.names.join(", ") : "—",
      category: extension.category,
      update,
    };
  }).filter((extension) => (status === "any" || (status === "update" ? extension.update : extension.status.toLowerCase() === status)) && (category === "any" || extension.category.toLowerCase() === category));
  return (
    <main>
      <HeadingHelp title="Extensions" text="This list is the extensions this site has installed. An optional extension that is not here can be installed from Status. Search finds an extension by name. Status limits the list to On, Off, or Update available. Category limits the list to Provided or Custom. Provided comes with the core. Custom is an extension in this site's custom folder. Click a heading to sort that column. A heading shows an arrow for the current sort. Required by says Core when the extension stays on, or names the extension that needs it. Update available opens Status. Disable leaves an extension installed. On stays on while an enabled extension depends on it. The pencil opens that extension." />
      <form method="get" className="panel people-filters">
        <div>
          <label htmlFor="extension-q">Search</label>
          <input id="extension-q" name="q" defaultValue={q} />
        </div>
        <div>
          <label htmlFor="extension-status">Status</label>
          <select id="extension-status" name="status" defaultValue={status}>
            <option value="any">Any</option>
            <option value="on">On</option>
            <option value="off">Off</option>
            <option value="update">Update available</option>
          </select>
        </div>
        <div>
          <label htmlFor="extension-category">Category</label>
          <select id="extension-category" name="category" defaultValue={category}>
            <option value="any">Any</option>
            <option value="provided">Provided</option>
            <option value="custom">Custom</option>
          </select>
        </div>
        <p className="actions"><button type="submit">Filter</button> {q || status !== "any" || category !== "any" ? <a href="/admin/extensions">Reset</a> : null}</p>
      </form>
      <ExtensionsIndex rows={rows} />
    </main>
  );
}
