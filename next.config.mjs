/** @type {import('next').NextConfig} */
process.env.NEXT_PRIVATE_BUILD_WORKER = process.env.NEXT_PRIVATE_BUILD_WORKER || "0";

const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: "/leaderboard",
        destination: "/standings",
      },
      {
        source: "/prize",
        destination: "/prize-team",
      },
      {
        source: "/login/prize",
        destination: "/login/prize-team",
      },
    ];
  },
};

export default nextConfig;
