import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // www付きは、wwwなしへまとめる
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.moneyfind.online" }],
        destination: "https://moneyfind.online/:path*",
        permanent: true,
      },
    ];
  },
  // 本番(moneyfind.online)以外のURLは、検索に出さない
  async headers() {
    return [
      {
        source: "/:path*",
        missing: [{ type: "host", value: "moneyfind.online" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default nextConfig;
