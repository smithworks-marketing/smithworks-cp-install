import type { UploadKind } from "@/lib/upload-kind";

function starts(bytes: Buffer, signature: number[]) {
  return signature.every((value, index) => bytes[index] === value);
}

function ascii(bytes: Buffer, start: number, length: number) {
  return bytes.subarray(start, start + length).toString("ascii");
}

export function uploadBytesMatch(kind: UploadKind, bytes: Buffer) {
  if (kind === "svg") return true;
  if (bytes.length < 12) return false;
  if (kind === "jpeg") return starts(bytes, [0xff, 0xd8, 0xff]);
  if (kind === "png") return starts(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (kind === "webp") return ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP";
  if (kind === "pdf") return ascii(bytes, 0, 4) === "%PDF";
  if (kind === "woff2") return ascii(bytes, 0, 4) === "wOF2";
  if (kind === "mp4") return ascii(bytes, 4, 4) === "ftyp";
  if (kind === "webm") return starts(bytes, [0x1a, 0x45, 0xdf, 0xa3]);
  return false;
}
