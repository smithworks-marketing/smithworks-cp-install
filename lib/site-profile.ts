import { getSetting } from "./data/operations";
import { readSiteDescription, readSiteName } from "./site-info";

export async function loadSiteProfile() {
  const [name, description] = await Promise.all([
    getSetting("site_name").catch(() => null),
    getSetting("site_description").catch(() => null),
  ]);
  return { name: readSiteName(name), description: readSiteDescription(description) };
}
