function setupAtRoot() {
  if (typeof document === "undefined") return false;
  return /(?:^|; )sw-setup=1(?:;|$)/.test(document.cookie);
}

export function usesAdminChrome(pathname: string) {
  return pathname.startsWith("/admin") || pathname === "/account" || pathname.startsWith("/account/") || pathname === "/setup" || pathname.startsWith("/setup/") || (pathname === "/" && setupAtRoot());
}

export function shouldReloadDocument(initialAdmin: boolean, pathname: string) {
  if (!pathname) return false;
  return usesAdminChrome(pathname) !== initialAdmin;
}

export function loadedDocumentAdmin(stored: boolean | undefined, initialAdmin: boolean) {
  return typeof stored === "boolean" ? stored : initialAdmin;
}

export function needsPublicStyleReload(pathname: string, hasPublicMarkup: boolean, hasPublicStyle: boolean) {
  if (!pathname || hasPublicStyle || !hasPublicMarkup) return false;
  return !(pathname.startsWith("/admin") || pathname === "/account" || pathname.startsWith("/account/") || pathname === "/setup" || pathname.startsWith("/setup/"));
}
