import fs from "node:fs";
import path from "node:path";

export type Manifest = {
  core: string;
  build: string;
  theme: { id: string; version: string };
  extensions: Array<{ id: string; version: string; enabled: boolean; bundled: boolean }>;
  modules?: Array<{ id: string; version: string }>;
  clientPackages: Array<{ id: string; version: string; enabled: boolean; core: string }>;
};

export function loadManifest(file = path.join(process.cwd(), "install", "manifest.json")): Manifest {
  return JSON.parse(fs.readFileSync(file, "utf8")) as Manifest;
}

export function preflight(manifest: Manifest, runningCore: string) {
  const errors: string[] = [];
  if (manifest.core !== runningCore) errors.push("Core pin does not match the running release.");
  if (!manifest.theme?.id || !manifest.theme.version) errors.push("Active theme version is missing.");
  for (const extension of manifest.extensions) {
    if (extension.bundled && !/^\d+\.\d+\.\d+$/.test(extension.version)) {
      errors.push(`${extension.id} needs a version.`);
    }
  }
  const ids = new Set<string>();
  for (const extension of manifest.extensions) {
    if (ids.has(extension.id)) errors.push(`Route or extension id ${extension.id} is duplicated.`);
    ids.add(extension.id);
  }
  for (const client of manifest.clientPackages) {
    if (!client.enabled) continue;
    if (client.core !== manifest.core) errors.push(`${client.id} does not support core ${manifest.core}.`);
  }
  return errors;
}
