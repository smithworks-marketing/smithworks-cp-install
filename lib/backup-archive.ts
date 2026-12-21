import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

type ZipEntry = { name: string; crc: number; size: number; compressedSize: number; offset: number };

function writeBuffer(fd: number, buffer: Buffer, offset: { value: number }) {
  fs.writeSync(fd, buffer);
  offset.value += buffer.length;
}

function addFile(fd: number, offset: { value: number }, entries: ZipEntry[], name: string, filePath: string) {
  const data = fs.readFileSync(filePath);
  const compressed = zlib.deflateRawSync(data);
  const crc = zlib.crc32(data);
  const header = Buffer.alloc(30);
  const bytes = Buffer.from(name);
  header.writeUInt32LE(0x04034b50, 0);
  header.writeUInt16LE(20, 4);
  header.writeUInt16LE(0x0800, 6);
  header.writeUInt16LE(8, 8);
  header.writeUInt32LE(crc >>> 0, 14);
  header.writeUInt32LE(compressed.length, 18);
  header.writeUInt32LE(data.length, 22);
  header.writeUInt16LE(bytes.length, 26);
  entries.push({ name, crc: crc >>> 0, size: data.length, compressedSize: compressed.length, offset: offset.value });
  writeBuffer(fd, header, offset);
  writeBuffer(fd, bytes, offset);
  writeBuffer(fd, compressed, offset);
}

function addTree(fd: number, offset: { value: number }, entries: ZipEntry[], base: string, prefix: string) {
  if (!fs.existsSync(base)) return;
  if (fs.statSync(base).isFile()) {
    addFile(fd, offset, entries, prefix, base);
    return;
  }
  for (const child of fs.readdirSync(base)) {
    const next = path.join(base, child);
    const name = prefix ? `${prefix}/${child}` : child;
    if (fs.statSync(next).isDirectory()) addTree(fd, offset, entries, next, name);
    else addFile(fd, offset, entries, name, next);
  }
}

export function writeZip(destination: string, root: string, names: string[]) {
  const fd = fs.openSync(destination, "w");
  const offset = { value: 0 };
  const entries: ZipEntry[] = [];
  try {
    for (const name of names) addTree(fd, offset, entries, path.join(root, name), name);
    const directoryStart = offset.value;
    for (const entry of entries) {
      const bytes = Buffer.from(entry.name);
      const header = Buffer.alloc(46);
      header.writeUInt32LE(0x02014b50, 0);
      header.writeUInt16LE(20, 4);
      header.writeUInt16LE(20, 6);
      header.writeUInt16LE(0x0800, 8);
      header.writeUInt16LE(8, 10);
      header.writeUInt32LE(entry.crc, 16);
      header.writeUInt32LE(entry.compressedSize, 20);
      header.writeUInt32LE(entry.size, 24);
      header.writeUInt16LE(bytes.length, 28);
      header.writeUInt32LE(entry.offset, 42);
      writeBuffer(fd, header, offset);
      writeBuffer(fd, bytes, offset);
    }
    const directorySize = offset.value - directoryStart;
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(entries.length, 8);
    end.writeUInt16LE(entries.length, 10);
    end.writeUInt32LE(directorySize, 12);
    end.writeUInt32LE(directoryStart, 16);
    writeBuffer(fd, end, offset);
  } finally {
    fs.closeSync(fd);
  }
}

type ReadZipEntry = { name: string; method: number; crc: number; size: number; compressedSize: number; local: number };

function readZipEntries(buf: Buffer) {
  let end = -1;
  const scan = Math.max(0, buf.length - 22 - 65535);
  for (let i = buf.length - 22; i >= scan; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error("That archive could not be read.");
  const count = buf.readUInt16LE(end + 8);
  const listed = buf.readUInt16LE(end + 10);
  if (count !== listed || count === 0xffff) throw new Error("That archive could not be read.");
  const entries: ReadZipEntry[] = [];
  let cursor = buf.readUInt32LE(end + 16);
  for (let index = 0; index < count; index++) {
    if (cursor + 46 > buf.length || buf.readUInt32LE(cursor) !== 0x02014b50) throw new Error("That archive could not be read.");
    const method = buf.readUInt16LE(cursor + 10);
    const crc = buf.readUInt32LE(cursor + 16);
    const compressedSize = buf.readUInt32LE(cursor + 20);
    const size = buf.readUInt32LE(cursor + 24);
    const nameLength = buf.readUInt16LE(cursor + 28);
    const extraLength = buf.readUInt16LE(cursor + 30);
    const commentLength = buf.readUInt16LE(cursor + 32);
    const local = buf.readUInt32LE(cursor + 42);
    const name = buf.subarray(cursor + 46, cursor + 46 + nameLength).toString("utf8");
    entries.push({ name, method, crc, size, compressedSize, local });
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

export function listZip(filePath: string) {
  return readZipEntries(fs.readFileSync(filePath)).map((entry) => entry.name);
}

export function extractZip(filePath: string, destination: string) {
  const buf = fs.readFileSync(filePath);
  const root = path.resolve(destination);
  fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  for (const entry of readZipEntries(buf)) {
    if (!entry.name || entry.name.endsWith("/")) continue;
    const parts = entry.name.split("/");
    if (parts.some((part) => !part || part === "." || part === ".." || part.includes("\\"))) throw new Error("That archive could not be read.");
    const target = path.resolve(root, ...parts);
    if (target !== root && !target.startsWith(root + path.sep)) throw new Error("That archive could not be read.");
    if (entry.local + 30 > buf.length || buf.readUInt32LE(entry.local) !== 0x04034b50) throw new Error("That archive could not be read.");
    const nameLength = buf.readUInt16LE(entry.local + 26);
    const extraLength = buf.readUInt16LE(entry.local + 28);
    const start = entry.local + 30 + nameLength + extraLength;
    const compressed = buf.subarray(start, start + entry.compressedSize);
    if (compressed.length !== entry.compressedSize) throw new Error("That archive could not be read.");
    const data = entry.method === 0 ? Buffer.from(compressed) : entry.method === 8 ? zlib.inflateRawSync(compressed) : null;
    if (!data || data.length !== entry.size || (zlib.crc32(data) >>> 0) !== entry.crc) throw new Error("That archive could not be read.");
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, data);
  }
}
