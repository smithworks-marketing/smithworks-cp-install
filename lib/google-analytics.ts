export const GOOGLE_ROLE_KEYS = ["staff", "admin", "user-manager", "dashboard-manager", "content-manager", "authenticated", "unverified", "anonymous"] as const;

export function googleSkipRoles(value: unknown) {
  const picked = new Set(Array.isArray(value) ? value : []);
  return GOOGLE_ROLE_KEYS.filter((key) => picked.has(key));
}

export function googleRoleSkipsTag(role: string, skipped: readonly string[]) {
  return skipped.includes(role);
}

export function googleMeasurementId(value: string) {
  const id = value.trim();
  return /^G-[A-Za-z0-9]+$/.test(id) ? id : "";
}

export function googleContainerId(value: string) {
  const id = value.trim();
  return /^GTM-[A-Za-z0-9]+$/.test(id) ? id : "";
}

export function googleTagChoice(kind: string, measurement: string, container: string) {
  if (kind === "tag-manager") {
    const id = googleContainerId(container);
    return { kind: id ? "tag-manager" as const : "" as const, id };
  }
  const id = googleMeasurementId(measurement);
  return { kind: id ? "analytics" as const : "" as const, id };
}

export function googleAnalyticsTag(value: string, nonce: string) {
  const id = googleMeasurementId(value);
  if (!id) return "";
  const token = nonce.replace(/[^A-Za-z0-9+/=]/g, "");
  return `<script async src="https://www.googletagmanager.com/gtag/js?id=${id}"></script><script nonce="${token}">window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${id}');</script>`;
}

export function googleTagMarkup(choice: { kind: string; id: string }, nonce: string) {
  if (choice.kind === "analytics") return { head: googleAnalyticsTag(choice.id, nonce), body: "" };
  if (choice.kind !== "tag-manager" || !googleContainerId(choice.id)) return { head: "", body: "" };
  const token = nonce.replace(/[^A-Za-z0-9+/=]/g, "");
  const head = `<script nonce="${token}">(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${choice.id}');</script>`;
  const body = `<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${choice.id}" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>`;
  return { head, body };
}
