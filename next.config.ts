import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    agentUpgrade: "security",
  },
  // WhatsApp and other link-preview clients only read the HTML <head>.
  // Dynamic title/OG metadata must be resolved there, not streamed into <body>.
  // Disables metadata streaming (slightly slower first byte on detail pages).
  htmlLimitedBots: /.*/,
  // The Arena live preview is served from an e2b.app subdomain in development.
  allowedDevOrigins: ["*.e2b.app", "127.0.0.1", "localhost"],
  images: {
    // External and R2 posters are rendered unoptimized by the UI. Do not expose
    // the server-side optimizer as an arbitrary URL fetcher (SSRF surface).
    remotePatterns: [],
    localPatterns: [{ pathname: "/uploads/**" }],
    dangerouslyAllowSVG: false,
    contentDispositionType: "inline",
    maximumRedirects: 0,
  },
  async headers() {
    return [{
      source: "/sw.js",
      headers: [
        { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        { key: "Service-Worker-Allowed", value: "/" },
      ],
    }, {
      source: "/manifest.webmanifest",
      headers: [{ key: "Cache-Control", value: "no-cache" }],
    }, {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }];
  },
  // Video/archive bytes go directly from the browser to R2. Next.js only
  // handles JSON metadata and signed URLs, so no large server body is needed.
};

export default nextConfig;
