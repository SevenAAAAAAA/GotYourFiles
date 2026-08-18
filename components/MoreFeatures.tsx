"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { MoreHorizontal, X, ChevronRight, Globe, Send, Code, Link2, FileArchive, Image as ImageIcon, SlidersHorizontal } from "lucide-react";
import { createPortal } from "react-dom";
import DomainGenerator from "./features/DomainGenerator";
import Base64Tool from "./features/Base64Tool";
import RepoUrlBuilder from "./features/RepoUrlBuilder";
import EscapeDecoder from "./features/EscapeDecoder";
import LanMessenger from "./features/LanMessenger";
import ImageCrawler from "./features/ImageCrawler";
import ImageConverter from "./features/ImageConverter";
import CompressWizard from "./features/CompressWizard";

export default function MoreFeatures({ isLocal }: { isLocal: boolean }) {
  const pathname = usePathname() || "/";
  const isEN = pathname.startsWith("/en");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [activeFeature, setActiveFeature] = useState<null | "domain" | "lan" | "base64" | "repo" | "escape" | "imageCrawler" | "imageConvert" | "compress" | "siteSettings">(null);

  const features = useMemo(
    () =>
      [
        {
          id: "domain" as const,
          title: isEN ? "Generate Domain" : "生成域名",
          desc: isEN
            ? "Enter a subdomain; rotates through preset bases."
            : "输入三级域名；按预设二级域名顺序循环输出。",
          icon: <Globe className="h-5 w-5" />,
        },
        {
          id: "lan" as const,
          title: isEN ? "LAN Message" : "局域网消息",
          desc: isEN ? "Send a message to LAN IP." : "给局域网 IP 发送消息。",
          icon: <Send className="h-5 w-5" />,
        },
        {
          id: "base64" as const,
          title: isEN ? "Base64" : "Base64解析",
          desc: isEN ? "Encode/decode with charset." : "按字符集进行编码/解码。",
          icon: <Code className="h-5 w-5" />,
        },
        {
          id: "repo" as const,
          title: isEN ? "GitHub URL" : "GitHub地址补齐",
          desc: isEN ? "Generate webappbox repo URL." : "输入仓库名自动补齐 GitHub 地址。",
          icon: <Link2 className="h-5 w-5" />,
        },
        {
          id: "escape" as const,
          title: isEN ? "Escape Decode" : "转义还原",
          desc: isEN ? "Decode escaped JSON/link text." : "把转义 JSON/链接内容还原为可读格式。",
          icon: <Code className="h-5 w-5" />,
        },
        {
          id: "imageConvert" as const,
          title: isEN ? "Image Format Convert" : "图片格式转换",
          desc: isEN ? "Batch convert images to one chosen format and pack ZIP." : "批量识别图片原格式，统一转换后打包 ZIP。",
          icon: <ImageIcon className="h-5 w-5" />,
        },
        {
          id: "imageCrawler" as const,
          title: isEN ? "Image Crawl ZIP" : "图片抓取打包",
          desc: isEN ? "Collect page images or URL lists into one ZIP." : "抓取网页图片或链接列表，自动打包 ZIP。",
          icon: <ImageIcon className="h-5 w-5" />,
        },
        {
          id: "compress" as const,
          title: isEN ? "Dynamic Popup File Compress" : "动态弹窗文件压缩",
          desc: isEN ? "Drag files to create downloadable zip." : "拖拽文件生成可下载的压缩包。",
          icon: <FileArchive className="h-5 w-5" />,
        },
        ...(isLocal
          ? [
              {
                id: "siteSettings" as const,
                title: isEN ? "Site Settings" : "站点信息配置",
                desc: isEN ? "Configure site name, owner and links." : "配置站名、所有者、标语和链接。",
                icon: <SlidersHorizontal className="h-5 w-5" />,
              },
            ]
          : []),
      ],
    [isEN, isLocal],
  );

  function close() {
    setOpen(false);
    setActiveFeature(null);
  }

  function handleBack() {
    setActiveFeature(null);
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center rounded-md border px-2 py-1 text-xs hover:bg-accent"
        aria-label={isEN ? "More Features" : "更多功能"}
        title={isEN ? "More Features" : "更多功能"}
      >
        <MoreHorizontal className="h-4 w-4" />
        <span className="ml-1">{isEN ? "More" : "更多功能"}</span>
      </button>
      {open && typeof document !== "undefined"
        ? createPortal(
            <div className="fixed inset-0 z-[1000] flex items-center justify-center overflow-y-auto bg-black/50 p-4">
              <div className="relative w-full max-w-3xl max-h-[calc(100dvh-1rem)] overflow-y-auto rounded-lg border bg-background p-4 shadow-lg [WebkitOverflowScrolling:touch]">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold">{isEN ? "More Features" : "更多功能"}</h2>
                  <button
                    onClick={close}
                    className="inline-flex items-center rounded-md border px-2 py-1 text-xs hover:bg-accent"
                    aria-label={isEN ? "Close" : "关闭"}
                    title={isEN ? "Close" : "关闭"}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {activeFeature === null ? (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {features.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          if (f.id === "siteSettings") {
                            close();
                            router.push(isEN ? "/en/settings/site" : "/settings/site");
                            return;
                          }
                          setActiveFeature(f.id);
                        }}
                        className="group flex min-h-20 items-center rounded-lg border bg-background p-3 text-sm transition-colors hover:bg-accent"
                        aria-label={f.title}
                        title={f.title}
                      >
                        <div className="flex items-center gap-3 flex-1 text-left">
                          <span className="inline-flex h-9 w-9 items-center justify-center rounded-md border bg-background">
                            {f.icon}
                          </span>
                          <div className="flex-1">
                            <div className="font-medium">{f.title}</div>
                            <div className="mt-0.5 text-xs text-muted-foreground truncate">{f.desc}</div>
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground" />
                      </button>
                    ))}
                  </div>
                ) : null}
                {activeFeature === "domain" ? <DomainGenerator isEN={isEN} onBack={handleBack} /> : null}
                {activeFeature === "base64" ? <Base64Tool isEN={isEN} onBack={handleBack} /> : null}
                {activeFeature === "repo" ? <RepoUrlBuilder isEN={isEN} onBack={handleBack} /> : null}
                {activeFeature === "escape" ? <EscapeDecoder isEN={isEN} onBack={handleBack} /> : null}
                {activeFeature === "lan" ? <LanMessenger isEN={isEN} onBack={handleBack} /> : null}
                {activeFeature === "imageCrawler" ? <ImageCrawler isEN={isEN} onBack={handleBack} /> : null}
                {activeFeature === "imageConvert" ? <ImageConverter isEN={isEN} onBack={handleBack} /> : null}
                {activeFeature === "compress" ? <CompressWizard isEN={isEN} onBack={handleBack} /> : null}
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  );
}
