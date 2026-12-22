export type AdminCrumbView = { label: string; href?: string };

export function showsAdminCrumbs(pathname: string) {
  return pathname.startsWith("/admin") || pathname === "/account" || pathname.startsWith("/account/");
}
