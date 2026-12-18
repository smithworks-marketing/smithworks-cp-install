export async function registerNode() {
  const { ensureDatabaseStarted } = await import("./lib/setup-boot");
  await ensureDatabaseStarted();
  try {
    const { ensureCustomDirectories } = await import("./lib/custom-directories");
    ensureCustomDirectories();
  } catch (error) {
    console.error("Custom folders could not be prepared", error instanceof Error ? error.message : "unknown");
  }
}
