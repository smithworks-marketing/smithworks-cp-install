const nextConfig = {
  output: "standalone",
  outputFileTracingIncludes: {
    "/admin/docs": ["./core/docs/**/*", "./core/modules/**/docs/**/*", "./themes/**/docs/**/*", "./themes/**/modules/**/docs/**/*", "./install/docs/**/*"],
    "/admin/docs/section/[id]": ["./core/docs/**/*", "./core/modules/**/docs/**/*", "./themes/**/docs/**/*", "./themes/**/modules/**/docs/**/*", "./install/docs/**/*"],
    "/admin/docs/source": ["./core/docs/**/*", "./core/modules/**/docs/**/*", "./themes/**/docs/**/*", "./themes/**/modules/**/docs/**/*", "./install/docs/**/*"],
    "/admin/docs/index": ["./core/docs/**/*", "./core/modules/**/docs/**/*", "./themes/**/docs/**/*", "./themes/**/modules/**/docs/**/*", "./install/docs/**/*"],
    "/guide/[token]": ["./core/docs/**/*", "./core/modules/**/docs/**/*", "./themes/**/docs/**/*", "./themes/**/modules/**/docs/**/*", "./install/docs/**/*"],
    "/guide/[token]/source": ["./core/docs/**/*", "./core/modules/**/docs/**/*", "./themes/**/docs/**/*", "./themes/**/modules/**/docs/**/*", "./install/docs/**/*"],
    "/api/manage/v1/docs": ["./core/docs/**/*", "./core/modules/**/docs/**/*", "./themes/**/docs/**/*", "./themes/**/modules/**/docs/**/*", "./install/docs/**/*"],
    "/": ["./recipe-import/**/*"],
    "/[...slug]": ["./recipe-import/**/*"],
  },
  poweredByHeader: false,
  serverExternalPackages: ["sharp", "nodemailer"],
  experimental: {
    serverActions: {
      bodySizeLimit: "80mb",
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default nextConfig;
