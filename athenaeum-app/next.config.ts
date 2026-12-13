import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  env: {
    // Keep multipart submissions below the function request limit.
    NEXT_PUBLIC_UPLOAD_HOST: process.env.VERCEL === "1" ? "vercel" : "self-hosted",
  },
  poweredByHeader: false,
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
      ],
    }];
  },
};

export default nextConfig;
