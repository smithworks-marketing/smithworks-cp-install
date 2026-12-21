import fs from "node:fs";
import path from "node:path";

export function filesDirectory() {
  if (process.env.FILES_DIR) return process.env.FILES_DIR;
  const home = process.env.HOME || "";
  if (process.env.NODE_ENV === "production" && home.startsWith("/home/")) return path.join(home, "smithworks-cp-files");
  return path.join(process.cwd(), "var", "files");
}

export function storedFile(storageKey: string) {
  const safe = path.basename(String(storageKey));
  if (!safe || safe === "." || safe === "..") throw new Error("Invalid file.");
  const directory = path.resolve(filesDirectory());
  const durable = path.resolve(directory, safe);
  if (durable !== path.join(directory, safe)) throw new Error("Invalid file.");
  if (fs.existsSync(durable)) return durable;
  const legacy = path.resolve(process.cwd(), "var", "files", safe);
  if (legacy !== durable && fs.existsSync(legacy)) {
    fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
    fs.copyFileSync(legacy, durable);
    return durable;
  }
  return durable;
}

export function removeStoredFile(storageKey: string) {
  const full = storedFile(storageKey);
  for (const candidate of [full, `${full}.w160.webp`, `${full}.w800.webp`, `${full}.w1600.webp`]) {
    if (fs.existsSync(candidate)) fs.unlinkSync(candidate);
  }
}
