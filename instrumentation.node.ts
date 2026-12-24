export async function registerNode() {
  const { ensureDatabaseStarted } = await import("./lib/setup-boot");
  await ensureDatabaseStarted();
  try {
    const { ensureCustomDirectories } = await import("./lib/custom-site");
    ensureCustomDirectories();
  } catch (error) {
    console.error("Custom folders could not be prepared", error instanceof Error ? error.message : "unknown");
  }
  try {
    const { closeAbandonedCoordinatorJobs, coordinatorHome, coordinatorHost } = await import("./lib/core-jobs");
    if (coordinatorHost()) closeAbandonedCoordinatorJobs(coordinatorHome());
  } catch (error) {
    console.error("A stopped core build could not be closed", error instanceof Error ? error.message : "unknown");
  }
}
