"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { saveBlob } from "@/lib/client/utils";
import FeaturePanel from "./FeaturePanel";

type CachedZipResult = {
  cacheId: string;
  filename: string;
  totalSize: number;
  expiresAt: number;
};

type ImageCrawlMode = "page" | "list";

type ImageCrawlResult = CachedZipResult & {
  progressId?: string;
  imageCount: number;
  checkedCount: number;
  skippedCount: number;
};

type ImageCrawlProgress = {
  progressId: string;
  phase: "idle" | "fetching-page" | "extracting" | "downloading" | "zipping" | "done" | "error" | "cancelled";
  current: number;
  total: number;
  savedCount: number;
  skippedCount: number;
  message: string;
  updatedAt: number;
};

export default function ImageCrawler({ isEN, onBack }: { isEN: boolean; onBack: () => void }) {
  const [imageCrawlMode, setImageCrawlMode] = useState<ImageCrawlMode>("page");
  const [imageCrawlPageUrl, setImageCrawlPageUrl] = useState("");
  const [imageCrawlListText, setImageCrawlListText] = useState("");
  const [imageCrawlSameOriginOnly, setImageCrawlSameOriginOnly] = useState(false);
  const [imageCrawlFormats, setImageCrawlFormats] = useState<string[]>(["jpg", "png", "webp"]);
  const [imageCrawlAspectRatios, setImageCrawlAspectRatios] = useState<string[]>([]);
  const [imageCrawlExactSizesText, setImageCrawlExactSizesText] = useState("");
  const [imageCrawlLimit, setImageCrawlLimit] = useState(20);
  const [imageCrawlFilename, setImageCrawlFilename] = useState("");
  const [imageCrawlAutoDownload, setImageCrawlAutoDownload] = useState(false);
  const [imageCrawlStatus, setImageCrawlStatus] = useState<"idle" | "crawling" | "ready" | "error">("idle");
  const [imageCrawlResult, setImageCrawlResult] = useState<ImageCrawlResult | null>(null);
  const [imageCrawlExpiryTime, setImageCrawlExpiryTime] = useState<number | null>(null);
  const [imageCrawlError, setImageCrawlError] = useState<string | null>(null);
  const [imageCrawlProgress, setImageCrawlProgress] = useState<ImageCrawlProgress | null>(null);
  const imageCrawlAbortRef = useRef<AbortController | null>(null);
  const imageCrawlProgressIdRef = useRef<string | null>(null);
  const imageCrawlAutoDownloadingCacheIdRef = useRef<string | null>(null);
  const imageCrawlAutoDownloadedCacheIdRef = useRef<string | null>(null);
  const [currentTime, setCurrentTime] = useState(Date.now());

  const imageFormatOptions = useMemo(
    () => [
      { value: "jpg", label: "JPG" },
      { value: "jpeg", label: "JPEG" },
      { value: "png", label: "PNG" },
      { value: "webp", label: "WEBP" },
      { value: "gif", label: "GIF" },
      { value: "bmp", label: "BMP" },
      { value: "svg", label: "SVG" },
      { value: "avif", label: "AVIF" },
    ],
    [],
  );
  const imageAspectRatioOptions = useMemo(
    () => [
      { value: "1:1", label: "1:1" },
      { value: "9:16", label: "9:16" },
      { value: "16:9", label: "16:9" },
      { value: "3:4", label: "3:4" },
      { value: "4:3", label: "4:3" },
      { value: "2:3", label: "2:3" },
    ],
    [],
  );
  const imageCrawlInProgressView = imageCrawlStatus === "crawling" || imageCrawlStatus === "error" || !!imageCrawlResult;
  const imageCrawlProgressPercent = imageCrawlProgress?.total
    ? Math.max(4, Math.min(100, Math.round((imageCrawlProgress.current / imageCrawlProgress.total) * 100)))
    : 12;

  async function releaseImageCrawlCache(cacheId?: string) {
    if (!cacheId) return;
    try {
      await fetch(`/api/image-crawl?id=${encodeURIComponent(cacheId)}`, {
        method: "DELETE",
      });
    } catch {}
  }

  async function releaseImageCrawlProgress(progressId?: string) {
    if (!progressId) return;
    try {
      await fetch(`/api/image-crawl?progressId=${encodeURIComponent(progressId)}`, {
        method: "DELETE",
      });
    } catch {}
  }

  function toggleImageCrawlFormat(format: string) {
    setImageCrawlFormats((prev) =>
      prev.includes(format) ? prev.filter((item) => item !== format) : [...prev, format],
    );
  }

  function toggleImageCrawlAspectRatio(ratio: string) {
    setImageCrawlAspectRatios((prev) =>
      prev.includes(ratio) ? prev.filter((item) => item !== ratio) : [...prev, ratio],
    );
  }

  function parseExactSizeFilters(text: string) {
    return text
      .split(/[\n,]/)
      .map((item) => item.trim())
      .filter(Boolean)
      .filter((item) => /^\d+\s*[x*]\s*\d+$/i.test(item));
  }

  async function handleImageCrawlSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (imageCrawlFormats.length === 0) {
      setImageCrawlStatus("error");
      setImageCrawlError(isEN ? "Please select at least one format" : "请至少选择一种图片格式");
      return;
    }
    if (imageCrawlMode === "page" && !imageCrawlPageUrl.trim()) {
      setImageCrawlStatus("error");
      setImageCrawlError(isEN ? "Please enter a page URL" : "请输入网页地址");
      return;
    }
    if (imageCrawlMode === "list" && !imageCrawlListText.trim()) {
      setImageCrawlStatus("error");
      setImageCrawlError(isEN ? "Please paste image URLs" : "请粘贴图片链接");
      return;
    }
    const exactSizeFilters = parseExactSizeFilters(imageCrawlExactSizesText);
    if (imageCrawlExactSizesText.trim() && exactSizeFilters.length === 0) {
      setImageCrawlStatus("error");
      setImageCrawlError(isEN ? "Exact sizes must look like 1024*1024 or 1080x1920" : "指定尺寸请按 1024*1024 或 1080x1920 这种格式填写");
      return;
    }

    await releaseImageCrawlCache(imageCrawlResult?.cacheId);
    await releaseImageCrawlProgress(imageCrawlProgressIdRef.current ?? imageCrawlResult?.progressId);
    imageCrawlAbortRef.current?.abort();
    const controller = new AbortController();
    const progressId = crypto.randomUUID();
    imageCrawlAbortRef.current = controller;
    imageCrawlProgressIdRef.current = progressId;
    setImageCrawlStatus("crawling");
    setImageCrawlError(null);
    setImageCrawlResult(null);
    setImageCrawlExpiryTime(null);
    setImageCrawlProgress({
      progressId,
      phase: "idle",
      current: 0,
      total: 0,
      savedCount: 0,
      skippedCount: 0,
      message: isEN ? "Task created" : "任务已创建",
      updatedAt: Date.now(),
    });

    try {
      const response = await fetch("/api/image-crawl", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          mode: imageCrawlMode,
          pageUrl: imageCrawlPageUrl.trim(),
          listText: imageCrawlListText,
          sameOriginOnly: imageCrawlMode === "page" ? imageCrawlSameOriginOnly : false,
          formats: imageCrawlFormats,
          aspectRatios: imageCrawlAspectRatios,
          exactSizes: exactSizeFilters,
          limit: imageCrawlLimit,
          filename: imageCrawlFilename.trim(),
          progressId,
        }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error || (isEN ? "Image crawl failed" : "图片抓取失败"));
      }

      const now = Date.now();
      setImageCrawlResult(data as ImageCrawlResult);
      setImageCrawlExpiryTime(typeof data?.expiresAt === "number" ? data.expiresAt : now + 5 * 60 * 1000);
      setCurrentTime(now);
      setImageCrawlStatus("ready");
    } catch (error) {
      setImageCrawlStatus("error");
      if (error instanceof DOMException && error.name === "AbortError") {
        setImageCrawlError(isEN ? "Crawl cancelled and cleaned up" : "抓取已结束并清理完成");
      } else {
        setImageCrawlError(error instanceof Error ? error.message : isEN ? "Image crawl failed" : "图片抓取失败");
      }
    } finally {
      if (imageCrawlAbortRef.current === controller) {
        imageCrawlAbortRef.current = null;
      }
    }
  }

  async function handleAbortImageCrawl() {
    imageCrawlAbortRef.current?.abort();
    imageCrawlAbortRef.current = null;
    await releaseImageCrawlCache(imageCrawlResult?.cacheId);
    await releaseImageCrawlProgress(imageCrawlProgressIdRef.current ?? imageCrawlResult?.progressId);
    imageCrawlProgressIdRef.current = null;
    setImageCrawlStatus("idle");
    setImageCrawlResult(null);
    setImageCrawlExpiryTime(null);
    setImageCrawlProgress(null);
    setImageCrawlError(isEN ? "Crawl cancelled and cleaned up" : "抓取已结束并清理完成");
  }

  const handleImageCrawlDownload = useCallback(async (options?: { silent?: boolean }): Promise<boolean> => {
    if (!imageCrawlResult) return false;
    try {
      if (!options?.silent) {
        setImageCrawlError(null);
      }
      const response = await fetch(`/api/image-crawl?id=${encodeURIComponent(imageCrawlResult.cacheId)}`);
      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(errorData?.error || (isEN ? "Download failed" : "下载失败"));
      }
      const blob = await response.blob();
      if (blob.size === 0) {
        throw new Error(isEN ? "Downloaded file is empty" : "下载文件为空");
      }
      saveBlob(blob, imageCrawlResult.filename);
      return true;
    } catch (error) {
      setImageCrawlError(error instanceof Error ? error.message : isEN ? "Download failed" : "下载失败");
      return false;
    }
  }, [imageCrawlResult, isEN]);

  function handleImageCrawlReset() {
    imageCrawlAbortRef.current?.abort();
    imageCrawlAbortRef.current = null;
    void releaseImageCrawlCache(imageCrawlResult?.cacheId);
    void releaseImageCrawlProgress(imageCrawlProgressIdRef.current ?? imageCrawlResult?.progressId);
    imageCrawlProgressIdRef.current = null;
    setImageCrawlMode("page");
    setImageCrawlPageUrl("");
    setImageCrawlListText("");
    setImageCrawlSameOriginOnly(false);
    setImageCrawlFormats(["jpg", "png", "webp"]);
    setImageCrawlAspectRatios([]);
    setImageCrawlExactSizesText("");
    setImageCrawlLimit(20);
    setImageCrawlFilename("");
    setImageCrawlAutoDownload(false);
    setImageCrawlStatus("idle");
    setImageCrawlResult(null);
    setImageCrawlExpiryTime(null);
    setImageCrawlProgress(null);
    setImageCrawlError(null);
    imageCrawlAutoDownloadingCacheIdRef.current = null;
    imageCrawlAutoDownloadedCacheIdRef.current = null;
  }

  useEffect(() => {
    if (imageCrawlStatus !== "crawling") {
      return;
    }
    const progressId = imageCrawlProgressIdRef.current;
    if (!progressId) {
      return;
    }

    let cancelled = false;
    const tick = async () => {
      try {
        const response = await fetch(`/api/image-crawl?progressId=${encodeURIComponent(progressId)}`, {
          cache: "no-store",
        });
        const data = await response.json().catch(() => null);
        if (!response.ok || cancelled || !data) return;
        setImageCrawlProgress(data as ImageCrawlProgress);
      } catch {}
    };

    void tick();
    const timer = window.setInterval(() => {
      void tick();
    }, 700);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [imageCrawlStatus]);

  useEffect(() => {
    if (!imageCrawlAutoDownload || imageCrawlStatus !== "ready" || !imageCrawlResult) {
      return;
    }
    const cacheId = imageCrawlResult.cacheId;
    if (
      imageCrawlAutoDownloadingCacheIdRef.current === cacheId ||
      imageCrawlAutoDownloadedCacheIdRef.current === cacheId
    ) {
      return;
    }

    imageCrawlAutoDownloadingCacheIdRef.current = cacheId;
    void handleImageCrawlDownload({ silent: true }).then((ok) => {
      if (ok) {
        imageCrawlAutoDownloadedCacheIdRef.current = cacheId;
      }
      if (imageCrawlAutoDownloadingCacheIdRef.current === cacheId) {
        imageCrawlAutoDownloadingCacheIdRef.current = null;
      }
    });
  }, [handleImageCrawlDownload, imageCrawlAutoDownload, imageCrawlStatus, imageCrawlResult]);

  useEffect(() => {
    if (!imageCrawlExpiryTime) {
      return;
    }

    const interval = setInterval(() => {
      const now = Date.now();
      setCurrentTime(now);

      if (imageCrawlExpiryTime && now >= imageCrawlExpiryTime) {
        setImageCrawlStatus("idle");
        setImageCrawlResult(null);
        setImageCrawlExpiryTime(null);
        setImageCrawlError(isEN ? "Image ZIP has expired. Please crawl again." : "图片 ZIP 已过期，请重新抓取。");
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [imageCrawlExpiryTime, isEN]);

  function handleBack() {
    handleImageCrawlReset();
    onBack();
  }

  return (
    <FeaturePanel isEN={isEN} title={isEN ? "Image Crawl ZIP" : "图片抓取打包"} onBack={handleBack}>
      <p className="mt-2 text-xs text-muted-foreground">
        {isEN
          ? "Grab page images or pasted image URLs, filter by format and count, then package them into one ZIP."
          : "支持抓取网页图片或直接粘贴图片链接，可按格式和数量筛选，完成后自动打包 ZIP。"}
      </p>
      {imageCrawlInProgressView ? (
        <div className="mt-3 space-y-3">
          <div className="rounded-md border bg-background p-3 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-medium">
                  {imageCrawlResult
                    ? (isEN ? "ZIP Ready" : "打包完成")
                    : imageCrawlStatus === "error"
                      ? (isEN ? "Crawl Failed" : "抓取失败")
                      : (isEN ? "Crawl Progress" : "抓取进度")}
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {imageCrawlMode === "page"
                    ? (isEN ? "Source: page URL" : "来源：网页地址")
                    : (isEN ? "Source: image URL list" : "来源：图片链接列表")}
                </p>
              </div>
              <button
                type="button"
                onClick={handleImageCrawlReset}
                className="inline-flex items-center rounded-md border px-2 py-1 text-xs hover:bg-accent"
              >
                {isEN ? "Back to Setup" : "返回设置"}
              </button>
            </div>

            <div className="rounded-md border bg-accent/20 p-2 text-[11px] text-muted-foreground">
              <div className="break-all">
                {imageCrawlMode === "page"
                  ? (imageCrawlPageUrl || (isEN ? "No page URL" : "未填写网页地址"))
                  : (isEN ? `URL count: ${imageCrawlListText.split(/[\n,]+/).map((item) => item.trim()).filter(Boolean).length}` : `链接数量：${imageCrawlListText.split(/[\n,]+/).map((item) => item.trim()).filter(Boolean).length}`)}
              </div>
              <div className="mt-1">
                {isEN ? "Limit" : "数量"}: {imageCrawlLimit}
                {" · "}
                {isEN ? "Formats" : "格式"}: {imageCrawlFormats.join(", ").toUpperCase()}
              </div>
            </div>

            {imageCrawlStatus === "crawling" && imageCrawlProgress ? (
              <div className="rounded-md border bg-accent/20 p-3">
                <div className="mb-1 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>{isEN ? "Progress" : "当前进度"}</span>
                  <span>
                    {imageCrawlProgress.total > 0
                      ? `${Math.min(imageCrawlProgress.current, imageCrawlProgress.total)} / ${imageCrawlProgress.total}`
                      : (isEN ? "Preparing..." : "准备中...")}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-blue-600 transition-all"
                    style={{ width: `${imageCrawlProgressPercent}%` }}
                  />
                </div>
                <div className="mt-2 space-y-1 text-[11px] text-muted-foreground">
                  <div>{imageCrawlProgress.message || (isEN ? "Working..." : "处理中...")}</div>
                  <div>
                    {isEN ? "Saved" : "已保存"}: {imageCrawlProgress.savedCount}
                    {" · "}
                    {isEN ? "Skipped" : "已跳过"}: {imageCrawlProgress.skippedCount}
                  </div>
                </div>
              </div>
            ) : null}

            {imageCrawlStatus === "crawling" ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAbortImageCrawl}
                  className="inline-flex items-center rounded-md border border-red-300 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50"
                >
                  {isEN ? "Stop Crawl" : "结束抓取"}
                </button>
                <p className="text-[11px] text-muted-foreground">
                  {isEN ? "If the target site is slow, you can stop the crawl and clean up immediately." : "如果目标站点响应慢，可以点击“结束抓取”立即中止并清理现场。"}
                </p>
              </div>
            ) : null}
          </div>

          {imageCrawlError ? (
            <div className="rounded-md border border-red-200 bg-red-50 p-3">
              <div className="text-xs font-medium text-red-700">
                {isEN ? "Last error" : "失败原因"}
              </div>
              <p className="mt-1 text-xs text-red-600">{imageCrawlError}</p>
            </div>
          ) : null}

          {imageCrawlResult && imageCrawlExpiryTime ? (
            <div className="rounded-md border border-green-200 bg-green-50 p-3">
              <div className="text-xs font-medium text-green-800 mb-2">
                {isEN ? "Image ZIP is ready" : "图片 ZIP 已生成"}
              </div>
              <div className="space-y-1 text-xs text-green-700">
                <div>{isEN ? "Saved images" : "已保存图片"}: {imageCrawlResult.imageCount}</div>
                <div>{isEN ? "Checked links" : "已检查链接"}: {imageCrawlResult.checkedCount}</div>
                <div>{isEN ? "Skipped" : "已跳过"}: {imageCrawlResult.skippedCount}</div>
                <div>{isEN ? "ZIP size" : "ZIP 大小"}: {(imageCrawlResult.totalSize / 1024).toFixed(1)} KB</div>
                <div className="text-blue-600 font-medium">
                  {isEN ? "Expires in: " : "剩余时间: "}
                  {Math.max(0, Math.floor((imageCrawlExpiryTime - currentTime) / 1000))}s
                </div>
                <div className="text-xs text-gray-500">
                  {isEN
                    ? "The ZIP is cached temporarily and will be auto-cleaned if not downloaded."
                    : "ZIP 仅做临时缓存，若未下载也会在过期后自动清理。"}
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void handleImageCrawlDownload();
                  }}
                  className="inline-flex items-center rounded-md border bg-blue-600 px-3 py-1.5 text-xs text-white hover:bg-blue-700"
                >
                  {isEN ? "Download ZIP" : "下载 ZIP"}
                </button>
                <button
                  type="button"
                  onClick={handleImageCrawlReset}
                  className="inline-flex items-center rounded-md border px-3 py-1.5 text-xs hover:bg-accent"
                >
                  {isEN ? "New Crawl" : "重新抓取"}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <form onSubmit={handleImageCrawlSubmit} className="mt-3 space-y-3">
          <div className="rounded-md border bg-background p-3 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setImageCrawlMode("page")}
                className={`rounded-md border px-3 py-2 text-xs ${imageCrawlMode === "page" ? "border-blue-500 text-blue-600" : "hover:bg-accent"}`}
              >
                {isEN ? "Page URL" : "网页地址"}
              </button>
              <button
                type="button"
                onClick={() => setImageCrawlMode("list")}
                className={`rounded-md border px-3 py-2 text-xs ${imageCrawlMode === "list" ? "border-blue-500 text-blue-600" : "hover:bg-accent"}`}
              >
                {isEN ? "Image URL List" : "图片链接列表"}
              </button>
            </div>

            {imageCrawlMode === "page" ? (
              <div className="space-y-2">
                <input
                  type="url"
                  value={imageCrawlPageUrl}
                  onChange={(e) => setImageCrawlPageUrl(e.target.value)}
                  placeholder={isEN ? "https://example.com/gallery" : "https://example.com/gallery"}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={imageCrawlSameOriginOnly}
                    onChange={(e) => setImageCrawlSameOriginOnly(e.target.checked)}
                  />
                  <span>{isEN ? "Only crawl same-origin images" : "仅抓取同域图片"}</span>
                </label>
                <p className="text-[11px] text-muted-foreground">
                  {isEN
                    ? "Turn this off for search/result pages, otherwise many external images will be filtered out."
                    : "搜索页/结果页通常要关闭这个选项，否则外链图片会被过滤掉。"}
                </p>
              </div>
            ) : (
              <textarea
                value={imageCrawlListText}
                onChange={(e) => setImageCrawlListText(e.target.value)}
                placeholder={isEN ? "One image URL per line, or separate with commas" : "每行一个图片链接，也可用逗号分隔"}
                className="h-28 w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">
                  {isEN ? "ZIP file name (optional)" : "ZIP 文件名（可选）"}
                </label>
                <input
                  type="text"
                  value={imageCrawlFilename}
                  onChange={(e) => setImageCrawlFilename(e.target.value)}
                  placeholder={isEN ? "image-pack" : "image-pack"}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">
                  {isEN ? "Max image count" : "最多抓取数量"}
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={imageCrawlLimit}
                  onChange={(e) => setImageCrawlLimit(Math.max(1, Math.min(100, Number(e.target.value) || 1)))}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 rounded-md border px-3 py-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={imageCrawlAutoDownload}
                onChange={(e) => setImageCrawlAutoDownload(e.target.checked)}
              />
              <span>{isEN ? "Auto download ZIP after crawl completes" : "抓取完成后自动下载 ZIP"}</span>
            </label>

            <div>
              <div className="mb-2 text-xs text-muted-foreground">
                {isEN ? "Formats" : "固定格式"}
              </div>
              <div className="grid grid-cols-4 gap-2">
                {imageFormatOptions.map((option) => (
                  <label key={option.value} className="flex items-center gap-2 rounded-md border px-2 py-1.5 text-xs">
                    <input
                      type="checkbox"
                      checked={imageCrawlFormats.includes(option.value)}
                      onChange={() => toggleImageCrawlFormat(option.value)}
                    />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 text-xs text-muted-foreground">
                {isEN ? "Aspect ratios (optional)" : "图片比例（可选）"}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {imageAspectRatioOptions.map((option) => (
                  <label key={option.value} className="flex items-center gap-2 rounded-md border px-2 py-1.5 text-xs">
                    <input
                      type="checkbox"
                      checked={imageCrawlAspectRatios.includes(option.value)}
                      onChange={() => toggleImageCrawlAspectRatio(option.value)}
                    />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-muted-foreground">
                {isEN ? "Exact sizes (optional)" : "指定尺寸（可选）"}
              </label>
              <textarea
                value={imageCrawlExactSizesText}
                onChange={(e) => setImageCrawlExactSizesText(e.target.value)}
                placeholder={isEN ? "1024*1024, 1080x1920" : "1024*1024, 1080x1920"}
                className="h-20 w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                {isEN
                  ? "Use comma or line breaks. Images are filtered by actual width and height."
                  : "可用逗号或换行分隔，系统会按图片真实宽高筛选。"}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="inline-flex items-center rounded-md border px-3 py-1.5 text-xs hover:bg-accent"
              >
                {isEN ? "Start Crawl" : "开始抓取"}
              </button>
              <button
                type="button"
                onClick={handleImageCrawlReset}
                className="ml-auto inline-flex items-center rounded-md border px-2 py-1 text-xs hover:bg-accent"
              >
                {isEN ? "Clear" : "清空"}
              </button>
            </div>
          </div>
        </form>
      )}
    </FeaturePanel>
  );
}
