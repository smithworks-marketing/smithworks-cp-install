export const SYSTEM_ALIAS_DESTINATIONS = [
  { path: "/search", title: "Search" },
  { path: "/login", title: "Sign in" },
  { path: "/account", title: "Account" },
  { path: "/dashboard", title: "Dashboard" },
  { path: "/support", title: "Support" },
] as const;

export function systemAliasDestination(path: string) {
  const clean = path.trim();
  return SYSTEM_ALIAS_DESTINATIONS.find((item) => item.path === clean) || null;
}

export function isSystemAliasDestination(path: string) {
  return Boolean(systemAliasDestination(path));
}
