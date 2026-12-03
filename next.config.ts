import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Chrome za izradu PDF-a na serveru ne smije se pakovati u bundle
  serverExternalPackages: ["@sparticuz/chromium", "puppeteer-core"],
  outputFileTracingIncludes: { "/api/procjene/[id]/pdf": ["./node_modules/@sparticuz/chromium/bin/**"] },
};

export default nextConfig;
