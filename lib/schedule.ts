const ZONE = "America/Boise";

export function scheduleInstant(date: string, time: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";
  const clock = /^\d{2}:\d{2}$/.test(time) ? time : "00:00";
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = clock.split(":").map(Number);
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  const utc = wall - zoneOffset(new Date(wall - zoneOffset(new Date(wall))));
  return new Date(utc).toISOString();
}

export function scheduleParts(stored: string) {
  const date = new Date(stored);
  if (!stored || Number.isNaN(date.getTime())) return { date: "", time: "" };
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const read = (type: string) => parts.find((part) => part.type === type)?.value || "";
  const hour = read("hour") === "24" ? "00" : read("hour");
  return { date: `${read("year")}-${read("month")}-${read("day")}`, time: `${hour}:${read("minute")}` };
}

function zoneOffset(date: Date) {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: ZONE, timeZoneName: "shortOffset", hour: "2-digit" })
    .formatToParts(date)
    .find((part) => part.type === "timeZoneName")?.value || "GMT";
  const match = name.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  if (!match) return 0;
  const sign = match[1] === "-" ? -1 : 1;
  return sign * (Number(match[2]) * 60 + Number(match[3] || 0)) * 60 * 1000;
}
