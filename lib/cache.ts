import fs from "node:fs";
import path from "node:path";
import { getSetting, setSetting } from "./data/operations";

function cacheDir() {
  return path.join(process.cwd(), "var", "cache");
}

export function readPublicCache(key: string) {
  const file = path.join(cacheDir(), `${key.replace(/[^a-zA-Z0-9_-]/g, "")}.json`);
  if (!fs.existsSync(file)) return null;
  return fs.readFileSync(file, "utf8");
}

export function writePublicCache(key: string, value: string) {
  const directory = cacheDir();
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, `${key.replace(/[^a-zA-Z0-9_-]/g, "")}.json`), value);
}

export async function bumpPublicCache() {
  await setSetting("cache_generation", String(Date.now()));
}

export async function rememberPublic<T>(key: string, signedIn: boolean, load: () => Promise<T>): Promise<T> {
  if (signedIn || (await getSetting("public_cache")) !== "on") return load();
  const generation = (await getSetting("cache_generation")) || "0";
  const cacheKey = `${generation}-${key}`;
  const cached = readPublicCache(cacheKey);
  if (cached) return JSON.parse(cached) as T;
  const value = await load();
  if (value) writePublicCache(cacheKey, JSON.stringify(value));
  return value;
}
