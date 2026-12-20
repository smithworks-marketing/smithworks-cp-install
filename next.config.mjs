const configModule = await import("./6b27ed7659b13.next.config.mjs");
const config = configModule.default ?? configModule;

config.output = "standalone";

export default config;