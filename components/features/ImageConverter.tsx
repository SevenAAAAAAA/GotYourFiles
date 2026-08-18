"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ImageConvertTargetFormat,
  detectImageFileFormat,
  isLikelyImageFile,
  convertImageFile,
  createUniqueFilename,
} from "@/lib/client/imageConvert";
import { saveBlob } from "@/lib/client/utils";
import { Image as ImageIcon } from "lucide-react";
import FeaturePanel from "./FeaturePanel";

type CachedZipResult = {
  cacheId: string;
  filename: string;
  totalSize: number;
  expiresAt: number;
};

type ImageConvertResult = CachedZipResult & {
  fileCount: number;
  convertedCount: number;
  sourceFormats: string[];
  targetFormat: ImageConvertTargetFormat;
};

type ImageConvertProgress = {
  current: number;
  total: number;
  message: string;
};

export default function ImageConverter({ isEN, onBack }: { isEN: boolean; onBack: () => void }) {
  const imageConvertTaskIdRef = useRef(0);
  const [imageConvertFiles, setImageConvertFiles] = useState<File[]>([]);
  const [imageConvertTargetFormat, setImageConvertTargetFormat] = useState<ImageConvertTargetFormat>("png");
  const [imageConvertQuality, setImageConvertQuality] = useState(0.92);
  const [imageConvertZipFilename, setImageConvertZipFilename] = useState("");
  const [imageConvertStatus, setImageConvertStatus] = useState<"idle" | "converting" | "uploading" | "ready" | "error">("idle");
  const [imageConvertResult, setImageConvertResult] = useState<ImageConvertResult | null>(null);
  const [imageConvertExpiryTime, setImageConvertExpiryTime] = useState<number | null>(null);
  const [imageConvertError, setImageConvertError] = useState<string | null>(null);
  const [imageConvertProgress, setImageConvertProgress] = useState<ImageConvertProgress | null>(null);
  const [currentTime, setCurrentTime] = useState(Date.now());

  const imageConvertTargetOptions = useMemo(
    () => [
      { value: "png" as const, label: "PNG" },
      { value: "jpeg" as const, label: "JPG" },
      { value: "webp" as const, label: "WEBP" },
    ],
    [],
  );
  const imageConvertInProgressView =
    imageConvertStatus === "converting" || imageConvertStatus === "uploading" || imageConvertStatus === "error" || !!imageConvertResult;
  const imageConvertProgressPercent = imageConvertProgress?.total
    ? Math.max(6, Math.min(100, Math.round((imageConvertProgress.current / imageConvertProgress.total) * 100)))
    : 10;
  const imageConvertDetectedFormats = useMemo(
    () => Array.from(new Set(imageConvertFiles.map((file) => detectImageFileFormat(file)))),
    [imageConvertFiles],
  );

  function filterImageFiles(files: File[]) {
    const validFiles = files.filter((file) => isLikelyImageFile(file));
    const invalidCount = files.length - validFiles.length;
    return { validFiles, invalidCount };
  }

  function handleImageConvertDrop(e: React.DragEvent) {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    if (files.length === 0) {
      return;
    }
    const { validFiles, invalidCount } = filterImageFiles(files);
    if (invalidCount > 0) {
      setImageConvertError(
        isEN
          ? `Only image files are supported. Skipped ${invalidCount} file(s).`
          : `仅支持图片文件，已跳过 ${invalidCount} 个非图片文件。`,
      );
    } else {
      setImageConvertError(null);
    }
    if (validFiles.length > 0) {
      setImageConvertFiles((prevFiles) => [...prevFiles, ...validFiles]);
      setImageConvertStatus("idle");
      setImageConvertResult(null);
      setImageConvertExpiryTime(null);
    }
  }

  function handleImageConvertDragOver(e: React.DragEvent) {
    e.preventDefault();
  }

  function handleImageConvertFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      const { validFiles, invalidCount } = filterImageFiles(files);
      if (invalidCount > 0) {
        setImageConvertError(
          isEN
            ? `Only image files are supported. Skipped ${invalidCount} file(s).`
            : `仅支持图片文件，已跳过 ${invalidCount} 个非图片文件。`,
        );
      } else {
        setImageConvertError(null);
      }
      if (validFiles.length > 0) {
        setImageConvertFiles((prevFiles) => [...prevFiles, ...validFiles]);
        setImageConvertStatus("idle");
        setImageConvertResult(null);
        setImageConvertExpiryTime(null);
      }
    }
    e.target.value = "";
  }

  async function handleImageConvertSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (imageConvertFiles.length === 0) {
      setImageConvertError(isEN ? "Please select images first" : "请先选择图片");
      return;
    }

    const taskId = imageConvertTaskIdRef.current + 1;
    imageConvertTaskIdRef.current = taskId;
    setImageConvertStatus("converting");
    setImageConvertError(null);
    setImageConvertResult(null);
    setImageConvertExpiryTime(null);
    setImageConvertProgress({
      current: 0,
      total: imageConvertFiles.length,
      message: isEN ? "Preparing image conversion..." : "准备开始图片转换...",
    });

    try {
      const convertedFiles: File[] = [];
      const sourceFormatSet = new Set<string>();
      const usedNames = new Set<string>();

      for (let index = 0; index < imageConvertFiles.length; index += 1) {
        if (imageConvertTaskIdRef.current !== taskId) {
          return;
        }

        const file = imageConvertFiles[index];
        sourceFormatSet.add(detectImageFileFormat(file));
        setImageConvertProgress({
          current: index,
          total: imageConvertFiles.length,
          message: isEN ? `Converting ${file.name}` : `正在转换 ${file.name}`,
        });
        const convertedFile = await convertImageFile(file, imageConvertTargetFormat, imageConvertQuality);
        const uniqueName = createUniqueFilename(convertedFile.name, usedNames);
        const normalizedFile =
          uniqueName === convertedFile.name
            ? convertedFile
            : new File([convertedFile], uniqueName, {
                type: convertedFile.type,
                lastModified: convertedFile.lastModified,
              });
        convertedFiles.push(normalizedFile);
        setImageConvertProgress({
          current: index + 1,
          total: imageConvertFiles.length,
          message: isEN ? `Converted ${index + 1}/${imageConvertFiles.length}` : `已完成 ${index + 1}/${imageConvertFiles.length}`,
        });
      }

      if (imageConvertTaskIdRef.current !== taskId) {
        return;
      }

      setImageConvertStatus("uploading");
      setImageConvertProgress({
        current: imageConvertFiles.length,
        total: imageConvertFiles.length,
        message: isEN ? "Uploading ZIP package..." : "正在上传 ZIP 包...",
      });

      const formData = new FormData();
      convertedFiles.forEach((file) => {
        formData.append("files", file);
      });
      if (imageConvertZipFilename.trim()) {
        formData.append("filename", imageConvertZipFilename.trim());
      }

      const response = await fetch("/api/compress", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || (isEN ? "ZIP creation failed" : "ZIP 生成失败"));
      }

      const data = await response.json();
      if (imageConvertTaskIdRef.current !== taskId) {
        return;
      }

      const now = Date.now();
      setImageConvertResult({
        ...(data as CachedZipResult & { fileCount: number }),
        convertedCount: convertedFiles.length,
        sourceFormats: Array.from(sourceFormatSet),
        targetFormat: imageConvertTargetFormat,
      });
      setImageConvertExpiryTime(typeof data?.expiresAt === "number" ? data.expiresAt : now + 5 * 60 * 1000);
      setCurrentTime(now);
      setImageConvertStatus("ready");
      setImageConvertProgress(null);
    } catch (error) {
      if (imageConvertTaskIdRef.current !== taskId) {
        return;
      }
      const message = error instanceof Error ? error.message : "";
      let readableMessage = message;
      if (message === "canvas_not_supported") {
        readableMessage = isEN ? "Current browser does not support canvas export" : "当前浏览器不支持 Canvas 导出";
      } else if (message === "image_load_failed") {
        readableMessage = isEN ? "Some images could not be loaded" : "部分图片无法读取";
      } else if (message === "invalid_image_size") {
        readableMessage = isEN ? "Some images have invalid dimensions" : "部分图片尺寸无效";
      } else if (message === "image_export_failed") {
        readableMessage = isEN ? "Image export failed" : "图片导出失败";
      } else if (message.startsWith("unsupported_target_")) {
        const format = message.replace("unsupported_target_", "").toUpperCase();
        readableMessage = isEN ? `Current browser cannot export ${format}` : `当前浏览器不支持导出 ${format}`;
      }
      setImageConvertStatus("error");
      setImageConvertError(readableMessage || (isEN ? "Image conversion failed" : "图片转换失败"));
    }
  }

  async function handleImageConvertDownload() {
    if (!imageConvertResult) {
      return;
    }

    try {
      setImageConvertError(null);
      const response = await fetch(`/api/compress?id=${imageConvertResult.cacheId}`);
      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        const detail = errorData?.error || `HTTP ${response.status}`;
        throw new Error(isEN ? `Download failed: ${detail}` : `下载失败：${detail}`);
      }

      const blob = await response.blob();
      if (blob.size === 0) {
        throw new Error(isEN ? "Downloaded ZIP is empty" : "下载的 ZIP 为空");
      }

      saveBlob(blob, imageConvertResult.filename);
    } catch (error) {
      setImageConvertError(error instanceof Error ? error.message : isEN ? "Download failed" : "下载失败");
    }
  }

  function handleImageConvertReset() {
    imageConvertTaskIdRef.current += 1;
    setImageConvertFiles([]);
    setImageConvertZipFilename("");
    setImageConvertStatus("idle");
    setImageConvertResult(null);
    setImageConvertExpiryTime(null);
    setImageConvertError(null);
    setImageConvertProgress(null);
    setImageConvertQuality(0.92);
    setImageConvertTargetFormat("png");
  }

  useEffect(() => {
    if (!imageConvertExpiryTime) {
      return;
    }

    const interval = setInterval(() => {
      const now = Date.now();
      setCurrentTime(now);

      if (imageConvertExpiryTime && now >= imageConvertExpiryTime) {
        setImageConvertStatus("idle");
        setImageConvertResult(null);
        setImageConvertExpiryTime(null);
        setImageConvertError(isEN ? "Converted ZIP has expired. Please convert again." : "转换后的 ZIP 已过期，请重新转换。");
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [imageConvertExpiryTime, isEN]);

  function handleBack() {
    handleImageConvertReset();
    onBack();
  }

  return (
    <FeaturePanel isEN={isEN} title={isEN ? "Image Format Convert" : "图片格式转换"} onBack={handleBack}>
      <p className="mt-2 text-xs text-muted-foreground">
        {isEN
          ? "Drag multiple images in, auto-detect source formats, convert them all to one selected format, then output one temporary ZIP."
          : "支持拖入多张图片，自动识别原格式，统一转换为指定格式后输出一个临时 ZIP。"}
      </p>
      {imageConvertInProgressView ? (
        <div className="mt-3 space-y-3">
          <div className="rounded-md border bg-background p-3 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-medium">
                  {imageConvertResult
                    ? (isEN ? "ZIP Ready" : "打包完成")
                    : imageConvertStatus === "error"
                      ? (isEN ? "Convert Failed" : "转换失败")
                      : imageConvertStatus === "uploading"
                        ? (isEN ? "Uploading ZIP" : "正在上传 ZIP")
                        : (isEN ? "Converting Images" : "正在转换图片")}
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {isEN
                    ? `Target format: ${imageConvertTargetFormat.toUpperCase()}`
                    : `目标格式：${imageConvertTargetFormat.toUpperCase()}`}
                </p>
              </div>
              <button
                type="button"
                onClick={handleImageConvertReset}
                className="inline-flex items-center rounded-md border px-2 py-1 text-xs hover:bg-accent"
              >
                {isEN ? "Back to Setup" : "返回设置"}
              </button>
            </div>

            <div className="rounded-md border bg-accent/20 p-2 text-[11px] text-muted-foreground">
              <div>
                {isEN ? "Images" : "图片数量"}: {imageConvertFiles.length}
                {" · "}
                {isEN ? "Detected formats" : "识别格式"}: {imageConvertDetectedFormats.join(", ") || "-"}
              </div>
              <div className="mt-1">
                {isEN ? "ZIP name" : "ZIP 名称"}: {imageConvertZipFilename.trim() || (isEN ? "Auto-generated" : "自动生成")}
              </div>
            </div>

            {!imageConvertResult && imageConvertProgress ? (
              <div className="rounded-md border bg-accent/20 p-3">
                <div className="mb-1 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>{isEN ? "Progress" : "当前进度"}</span>
                  <span>{`${Math.min(imageConvertProgress.current, imageConvertProgress.total)} / ${imageConvertProgress.total}`}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-blue-600 transition-all"
                    style={{ width: `${imageConvertProgressPercent}%` }}
                  />
                </div>
                <div className="mt-2 text-[11px] text-muted-foreground">
                  {imageConvertProgress.message}
                </div>
              </div>
            ) : null}
          </div>

          {imageConvertError ? (
            <div className="rounded-md border border-red-200 bg-red-50 p-3">
              <div className="text-xs font-medium text-red-700">
                {isEN ? "Last error" : "失败原因"}
              </div>
              <p className="mt-1 text-xs text-red-600">{imageConvertError}</p>
            </div>
          ) : null}

          {imageConvertResult && imageConvertExpiryTime ? (
            <div className="rounded-md border border-green-200 bg-green-50 p-3">
              <div className="mb-2 text-xs font-medium text-green-800">
                {isEN ? "Converted ZIP is ready" : "转换 ZIP 已生成"}
              </div>
              <div className="space-y-1 text-xs text-green-700">
                <div>{isEN ? "Converted files" : "已转换文件"}: {imageConvertResult.convertedCount}</div>
                <div>{isEN ? "Source formats" : "原始格式"}: {imageConvertResult.sourceFormats.join(", ") || "-"}</div>
                <div>{isEN ? "Target format" : "目标格式"}: {imageConvertResult.targetFormat.toUpperCase()}</div>
                <div>{isEN ? "ZIP size" : "ZIP 大小"}: {(imageConvertResult.totalSize / 1024).toFixed(1)} KB</div>
                <div className="font-medium text-blue-600">
                  {isEN ? "Expires in: " : "剩余时间: "}
                  {Math.max(0, Math.floor((imageConvertExpiryTime - currentTime) / 1000))}s
                </div>
                <div className="text-xs text-gray-500">
                  {isEN
                    ? "The ZIP is cached temporarily and will be auto-cleaned after expiration."
                    : "ZIP 只会临时缓存，到期后会自动清理。"}
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void handleImageConvertDownload();
                  }}
                  className="inline-flex items-center rounded-md border bg-blue-600 px-3 py-1.5 text-xs text-white hover:bg-blue-700"
                >
                  {isEN ? "Download ZIP" : "下载 ZIP"}
                </button>
                <button
                  type="button"
                  onClick={handleImageConvertReset}
                  className="inline-flex items-center rounded-md border px-3 py-1.5 text-xs hover:bg-accent"
                >
                  {isEN ? "New Convert" : "重新转换"}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <form onSubmit={handleImageConvertSubmit} className="mt-3 space-y-3">
          <div className="rounded-md border bg-background p-3 space-y-3">
            <div
              onDrop={handleImageConvertDrop}
              onDragOver={handleImageConvertDragOver}
              className="flex min-h-[120px] w-full cursor-pointer flex-col items-center justify-center rounded-md border-2 border-dashed bg-background p-4 text-center transition-colors hover:bg-accent/50"
              onClick={() => document.getElementById("image-convert-file-input")?.click()}
            >
              <ImageIcon className="mb-2 h-8 w-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {isEN ? "Drag images here or click to select" : "拖拽图片到此处或点击选择"}
              </p>
              <input
                id="image-convert-file-input"
                type="file"
                multiple
                accept="image/*,.png,.jpg,.jpeg,.webp,.gif,.bmp,.svg,.avif"
                onChange={handleImageConvertFileSelect}
                className="hidden"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">
                  {isEN ? "Target format" : "目标格式"}
                </label>
                <select
                  value={imageConvertTargetFormat}
                  onChange={(e) => setImageConvertTargetFormat(e.target.value as ImageConvertTargetFormat)}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {imageConvertTargetOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">
                  {isEN ? "ZIP file name (optional)" : "ZIP 文件名（可选）"}
                </label>
                <input
                  type="text"
                  value={imageConvertZipFilename}
                  onChange={(e) => setImageConvertZipFilename(e.target.value)}
                  placeholder={isEN ? "converted-images" : "converted-images"}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                <span>{isEN ? "Quality" : "质量"}</span>
                <span>{Math.round(imageConvertQuality * 100)}%</span>
              </div>
              <input
                type="range"
                min={60}
                max={100}
                step={1}
                value={Math.round(imageConvertQuality * 100)}
                onChange={(e) => setImageConvertQuality(Number(e.target.value) / 100)}
                className="w-full"
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                {imageConvertTargetFormat === "png"
                  ? (isEN ? "PNG ignores quality and preserves lossless output." : "PNG 会忽略质量设置，保持无损导出。")
                  : (isEN ? "Higher quality usually means larger file size." : "质量越高通常文件越大。")}
              </p>
            </div>

            {imageConvertFiles.length > 0 ? (
              <div className="rounded-md border bg-background p-3">
                <div className="mb-2 text-xs font-medium">
                  {isEN ? "Selected images" : "已选图片"} ({imageConvertFiles.length})
                </div>
                <div className="max-h-40 space-y-1 overflow-y-auto">
                  {imageConvertFiles.map((file, index) => (
                    <div key={`${file.name}-${index}`} className="flex items-center justify-between text-xs">
                      <span className="truncate pr-2" title={file.name}>{file.name}</span>
                      <span className="shrink-0 text-muted-foreground">
                        {detectImageFileFormat(file)} · {(file.size / 1024).toFixed(1)} KB
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="rounded-md border bg-accent/20 p-2 text-[11px] text-muted-foreground">
              {isEN
                ? "Supports batch conversion. The final ZIP uses temporary cache and will be auto-cleaned after expiration."
                : "支持批量转换，最终 ZIP 只做临时缓存，过期后会自动清理。"}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {isEN
                ? "Note: GIF/SVG are rasterized during export. Animated GIF keeps only a single rendered frame."
                : "说明：GIF/SVG 转换时会栅格化导出；动画 GIF 仅保留单帧渲染结果。"}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="inline-flex items-center rounded-md border px-3 py-1.5 text-xs hover:bg-accent"
              >
                {isEN ? "Start Convert" : "开始转换"}
              </button>
              <button
                type="button"
                onClick={handleImageConvertReset}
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
