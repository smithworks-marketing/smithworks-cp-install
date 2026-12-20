export async function registerNode() {
  const { ensureDatabaseStarted } = await import("./lib/setup-boot");
  await ensureDatabaseStarted();
  try {
    const { ensureCustomDirectories } = await import("./lib/custom-site");
    ensureCustomDirectories();
  } catch (error) {
    console.error("Custom folders could not be prepared", error instanceof Error ? error.message : "unknown");
  }
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  if (process.env.APP_BASE_URL !== "https://recipes.jencorey.com") return;
  try {
    const { alignRecipePages, importRecipeLibrary } = await import("./lib/recipe-import-boot");
    await importRecipeLibrary();
    await alignRecipePages();
  } catch (error) {
    console.error("Recipe library import failed", error instanceof Error ? error.message : "unknown");
  }
}
