export function newerVersion(left: string, right: string): boolean;

type VersionRow = { id: string; version: string; enabled?: boolean; bundled?: boolean };

export type PinnedManifest = {
  core: string;
  theme?: { id: string; version: string };
  extensions?: VersionRow[];
  modules?: VersionRow[];
};

export type DiskVersions = {
  core?: string;
  themes?: Record<string, string>;
  extensions?: Record<string, string>;
  modules?: Record<string, string>;
};

export function raiseManifestPins<T extends PinnedManifest>(manifest: T, versions: DiskVersions): T;
export function versionsOnDisk(root: string): DiskVersions;
export function applyManifestPins(root?: string): PinnedManifest;
