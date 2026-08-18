import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getSiteEn } from "@/lib/serverData";

export function generateMetadata(): Metadata {
  const siteEn = getSiteEn();
  return {
    // title 交给根布局统一处理（siteName 中英一致，避免 template 重复拼接）
    description: "LAN file sharing: browse, package, and distribute with one link.",
    openGraph: {
      title: siteEn.siteName,
      description: "LAN file sharing: browse, package, and distribute with one link.",
      locale: "en_US",
      siteName: siteEn.siteName,
    },
  };
}

export default function EnLayout({ children }: { children: ReactNode }) {
  return children;
}
