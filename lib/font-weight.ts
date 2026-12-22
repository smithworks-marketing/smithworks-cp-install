import fs from "node:fs";
import { create } from "fontkit";
import { storedFile } from "@/lib/files-storage";

type Face = {
  familyName?: string;
  variationAxes?: { wght?: { min?: number; max?: number } };
  "OS/2"?: { usWeightClass?: number };
  fonts?: Face[];
};

function whole(value: number | undefined) {
  const number = Math.round(Number(value));
  return number >= 1 && number <= 1000 ? number : 0;
}

function weightOf(face: Face) {
  const chosen = face.fonts?.[0] || face;
  const min = whole(chosen.variationAxes?.wght?.min);
  const max = whole(chosen.variationAxes?.wght?.max);
  if (min && max && min < max) return `${min} ${max}`;
  const weight = whole(chosen["OS/2"]?.usWeightClass);
  return weight ? String(weight) : "400";
}

export function fontFactsFromBytes(bytes: Buffer) {
  try {
    const face = create(bytes);
    const chosen = face.fonts?.[0] || face;
    return { family: String(chosen.familyName || "").replace(/["']/g, "").trim(), weight: weightOf(chosen) };
  } catch {
    return { family: "", weight: "400" };
  }
}

export function fontWeightFromBytes(bytes: Buffer) {
  return fontFactsFromBytes(bytes).weight;
}

export function fontFactsFromFile(filePath: string) {
  try {
    if (!fs.existsSync(filePath)) return { family: "", weight: "400" };
    return fontFactsFromBytes(fs.readFileSync(filePath));
  } catch {
    return { family: "", weight: "400" };
  }
}

export function fontWeightFromFile(filePath: string) {
  return fontFactsFromFile(filePath).weight;
}

export function fontWeightFromStorage(storageKey: string) {
  try {
    return fontWeightFromFile(storedFile(storageKey));
  } catch {
    return "400";
  }
}
