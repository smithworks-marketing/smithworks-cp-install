const FALLBACK = "America/Boise";

export function siteTimeZone(value: string | null | undefined) {
  const zone = String(value || "").trim();
  if (!zone) return FALLBACK;
  try {
    Intl.DateTimeFormat("en-US", { timeZone: zone }).format(0);
    return zone;
  } catch {
    return FALLBACK;
  }
}

function parts(value: string, timeZone: string, options: Intl.DateTimeFormatOptions) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-US", { ...options, timeZone: siteTimeZone(timeZone) }).formatToParts(date);
}

function part(list: Intl.DateTimeFormatPart[], type: string) {
  return list.find((item) => item.type === type)?.value || "";
}

export function formatSiteTime(value: string, timeZone: string) {
  const list = parts(value, timeZone, { month: "numeric", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
  if (!list) return "";
  const period = part(list, "dayPeriod").toLowerCase().replace(/[^a-z]/g, "");
  return `${part(list, "month")}/${part(list, "day")}/${part(list, "year")}, ${part(list, "hour")}:${part(list, "minute")}${period}`;
}

export function siteDay(value: string, timeZone: string) {
  const list = parts(value, timeZone, { year: "numeric", month: "2-digit", day: "2-digit" });
  if (!list) return "";
  return `${part(list, "year")}-${part(list, "month")}-${part(list, "day")}`;
}
