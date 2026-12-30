import { stagingUrl } from "./staging.mjs";
stagingUrl(process.env);
if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32)
  throw new Error("Falta un AUTH_SECRET independiente de pruebas");

/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.bilbohammer.es",
      },
    ],
    unoptimized: true,
  },
  // Server Actions ya vienen activadas por defecto; no hace falta 'experimental'
};

export default nextConfig;
