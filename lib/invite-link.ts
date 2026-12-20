function sitePath(path: string, base = process.env.APP_BASE_URL || "") {
  const origin = base.trim().replace(/\/$/, "");
  if (!origin) return path;
  try {
    const url = new URL(origin);
    if (url.protocol !== "https:" && url.protocol !== "http:") return path;
    return `${url.origin}${path}`;
  } catch {
    return path;
  }
}

export function inviteUrl(token: string, base = process.env.APP_BASE_URL || "") {
  return sitePath(`/invite/${token}`, base);
}

export function resetUrl(token: string, base = process.env.APP_BASE_URL || "") {
  return sitePath(`/reset/${token}`, base);
}
