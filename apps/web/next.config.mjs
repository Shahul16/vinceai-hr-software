import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js";
import path from "node:path";
import { fileURLToPath } from "node:url";

const webRoot = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
export default (phase) => ({
  // Keep `next dev` isolated from a concurrent production build. Sharing
  // `.next` lets one process delete chunks that the other process is serving.
  distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",

  // Ensure Vercel's output file tracer follows monorepo workspace symlinks
  // in node_modules/.pnpm for native packages such as @node-rs/argon2 and Prisma.
  outputFileTracingRoot: path.join(webRoot, "../.."),
  outputFileTracingIncludes: {
    "/**/*": [
      "../../node_modules/.pnpm/@prisma+client@*/node_modules/.prisma/client/**",
      "../../node_modules/.pnpm/@node-rs+argon2*/node_modules/@node-rs/**"
    ]
  },

  reactStrictMode: true,

  // Workspace packages ship TypeScript source, so Next compiles them.
  transpilePackages: [
    "@vw/core", "@vw/db", "@vw/auth", "@vw/billing",
    "@vw/obligations", "@vw/rules", "@vw/workdays"
  ],

  // Packages that must NOT be bundled by webpack and are `require`d at
  // runtime instead. Both would otherwise break the build:
  //   - @node-rs/argon2 ships a native .node binary webpack cannot parse
  //   - @prisma/client is generated at build time and resolves its engine
  //     from disk at runtime
  serverExternalPackages: ["@node-rs/argon2", "@prisma/client", ".prisma/client"],

  // serverExternalPackages does not reach a dependency pulled in through a
  // transpiled workspace package, so the native module is externalised at the
  // webpack level too. Without this the build dies parsing a .node binary.
  webpack: (config, { isServer }) => {
    if (process.env["VERCEL"]) {
      // Avoid stale Vercel build-cache symlink corruption in pnpm monorepos during /_not-found prerendering.
      config.cache = false;
    }
    config.resolve.alias = {
      ...config.resolve.alias,
      "@": webRoot
    };
    if (isServer) {
      config.externals = [
        ...(Array.isArray(config.externals) ? config.externals : [config.externals].filter(Boolean)),
        { "@node-rs/argon2": "commonjs @node-rs/argon2" }
      ];
    }
    return config;
  },

  // Fail the deploy on a type or lint error rather than shipping it. The
  // defaults already do this; stated explicitly so nobody "fixes" a red
  // build by turning the check off.
  typescript: { ignoreBuildErrors: false },
  eslint: { ignoreDuringBuilds: false },
  async headers() {
    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://js.stripe.com",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self' https://api.stripe.com",
      "frame-src https://js.stripe.com https://checkout.stripe.com",
      "form-action 'self' https://checkout.stripe.com https://billing.stripe.com",
      "frame-ancestors 'none'",
      "object-src 'none'",
      "base-uri 'self'",
      "upgrade-insecure-requests"
    ].join("; ");

    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: csp },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-DNS-Prefetch-Control", value: "off" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" }
      ]
    }];
  }
});
