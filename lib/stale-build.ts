const KEY = "sw-stale-build-reload";

export function isStaleBuildError(value: unknown) {
  const text = errorText(value).toLowerCase();
  if (!text) return false;
  return text.includes("failed to find server action")
    || text.includes("older or newer deployment")
    || text.includes("unrecognizedactionerror")
    || (text.includes("server action") && text.includes("was not found"));
}

export function reloadForStaleBuild() {
  if (typeof window === "undefined") return false;
  const mark = `${location.pathname}${location.search}`;
  try {
    if (sessionStorage.getItem(KEY) === mark) return false;
    sessionStorage.setItem(KEY, mark);
  } catch {
    /* private browsing can block storage */
  }
  location.reload();
  return true;
}

export function clearStaleBuildReload() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* private browsing can block storage */
  }
}

function errorText(value: unknown) {
  if (typeof value === "string") return value;
  if (value instanceof Error) return `${value.name} ${value.message}`;
  if (value && typeof value === "object" && "message" in value) return String((value as { message?: unknown }).message || "");
  return "";
}
