import type { NextConfig } from "next";

const isDevelopment = process.env.NODE_ENV !== "production";

function apiOrigin(): string {
  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  if (!base) return isDevelopment ? "http://localhost:3001" : "";

  try {
    return new URL(base).origin;
  } catch {
    throw new Error("NEXT_PUBLIC_API_BASE_URL must be an absolute URL.");
  }
}

/**
 * Browser-enforced limits that back up the application code: the page cannot
 * be framed, cannot talk to hosts other than itself and the UPP API, and
 * cannot load plugins. 'unsafe-inline' for scripts is required by Next.js
 * hydration without a nonce middleware; moving to nonces is a planned
 * hardening step.
 */
function contentSecurityPolicy(): string {
  const api = apiOrigin();

  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    `connect-src 'self' ${api}${isDevelopment ? " ws://localhost:3000" : ""}`.trim(),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy() },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
