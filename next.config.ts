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
  // 準備が整うまで、どのURLも検索に出さない(2027-01-02〜)
  // 公開するときは missing: [{ type: "host", value: "moneyfind.online" }] を戻し、本番だけ外す
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default nextConfig;
