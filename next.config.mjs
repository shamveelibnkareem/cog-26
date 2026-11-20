/** @type {import('next').NextConfig} */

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
        source: "/result",
        destination: "/results",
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
