const configModule = await import("./6b298f85f2295.next.config.mjs");
const config = configModule.default ?? configModule;

config.output = "standalone";

export default config;