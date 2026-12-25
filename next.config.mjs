/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The picture maker for posts reads these from disk, so they have to travel with it.
  experimental: { outputFileTracingIncludes: { "/api/social/card": ["./assets/fonts/*.ttf", "./public/samples/*.webp"] } },
};

export default nextConfig;
