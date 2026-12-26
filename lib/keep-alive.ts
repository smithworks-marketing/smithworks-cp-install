import { extensionAllows, extensionSetRole } from "@/lib/extension-access";
import { enabledExtensionIds, extensionViewerRank, loadExtensionAccess } from "@/lib/extension-state";

export async function canUseKeepAlive(personId: string | null) {
  if (!(await enabledExtensionIds()).has("keep-alive")) return false;
  const role = extensionSetRole(await loadExtensionAccess(), "keep-alive", "use");
  return extensionAllows(await extensionViewerRank(personId), role);
}
