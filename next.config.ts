import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Offline: navigations wait for the network instead of failing, and useOffline() drives the banner.
  // A prefetched page stays usable for a whole shopping trip (default 5 min): past it, leaving
  // « En courses » for /kaddy needs the network again, and in a shop with no signal useOffline
  // keeps that navigation waiting (the « Terminer » button seemed stuck).
  experimental: { useOffline: true, staleTimes: { static: 3 * 60 * 60 } },
  // A stray C:\code\package-lock.json would otherwise be taken as the workspace root.
  turbopack: { root: import.meta.dirname },
};

export default nextConfig;
