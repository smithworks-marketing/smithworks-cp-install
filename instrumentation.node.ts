export async function registerNode() {
  const { ensureDatabaseStarted } = await import("./lib/setup-boot");
  await ensureDatabaseStarted();
}
