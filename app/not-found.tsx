"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function NotFound() {
  const pathname = usePathname();
  const isEN = pathname?.startsWith("/en");

  return (
    <section className="mx-auto max-w-6xl px-4 py-24 text-center">
      <h1 className="text-4xl font-semibold">{isEN ? "Page Not Found" : "页面未找到"}</h1>
      <p className="mt-2 text-muted-foreground">
        {isEN ? "The page you are looking for does not exist." : "你访问的页面不存在。"}
      </p>
      <Link
        href={isEN ? "/en" : "/"}
        className="mt-6 inline-flex rounded-md bg-primary text-primary-foreground px-4 py-2 text-sm font-medium"
      >
        {isEN ? "Back Home" : "返回首页"}
      </Link>
    </section>
  );
}
