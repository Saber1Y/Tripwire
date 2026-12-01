import type { NextConfig } from "next";

/**
 * When hosted, the browser calls the indexer through this site (`/indexer/...`), and the site forwards the request
 * server-side to INDEXER_ORIGIN. Browsers then only ever talk HTTPS to one origin, so a plain-HTTP indexer on a VPS
 * works without mixed-content blocking or CORS. Locally, INDEXER_ORIGIN is unset and the app calls the indexer
 * directly at NEXT_PUBLIC_INDEXER_URL.
 */
const indexerOrigin = process.env.INDEXER_ORIGIN?.replace(/\/+$/, "");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return indexerOrigin ? [{ source: "/indexer/:path*", destination: `${indexerOrigin}/:path*` }] : [];
  },
};

export default nextConfig;
