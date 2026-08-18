import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // 目录浏览、API、管理页面不应被搜索引擎收录
      disallow: ["/projects/", "/api/", "/settings/"],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
