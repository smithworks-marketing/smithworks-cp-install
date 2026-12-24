export function iconFileId(id: string) {
  const raw = id.startsWith("file:") ? id.slice(5) : "";
  return /^[A-Za-z0-9_-]{8,64}$/.test(raw) ? raw : "";
}

export function iconFileSvg(id: string) {
  const fileId = iconFileId(id);
  return fileId ? `<img class="sw-btn-icon" src="/files/${fileId}?inline=1" alt="">` : "";
}
