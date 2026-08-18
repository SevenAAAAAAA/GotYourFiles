export type LanAutoDownloadTask = {
  fileName: string;
  downloadUrl: string;
};

export function extractLanMessageStatus(rawMessage: string) {
  const normalized = rawMessage.trim().replace(/^["“]\s*/, "").replace(/\s*["”]$/, "");
  const matched = normalized.match(/^[^：:\n]+\s*[：:]\s*([^；;\n]+)/);
  return matched?.[1]?.trim() ?? "";
}

export function shouldSkipLanAutoDownloadByStatus(status: string) {
  return /已删除|删除|deleted/i.test(status);
}

export function parseLanAutoDownloadTask(rawMessage: string): LanAutoDownloadTask | null {
  const normalized = rawMessage.trim().replace(/^["“]\s*/, "").replace(/\s*["”]$/, "");
  const matched = normalized.match(/^([^：:\n]+)\s*[：:][\s\S]*?下载地址\s*[：:]\s*`?(https?:\/\/[^\s`"'”]+)`?/i);
  if (!matched) {
    return null;
  }
  const rawName = matched[1]?.trim() ?? "";
  const codeMatched = rawName.match(/^(.+?-合B)(?:-|$)/);
  if (!codeMatched) {
    return null;
  }
  const sourceUrl = matched[2]?.trim();
  if (!sourceUrl) {
    return null;
  }
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(sourceUrl);
  } catch {
    return null;
  }
  const rawPathParam = parsedUrl.searchParams.get("p");
  if (!rawPathParam) {
    return null;
  }
  const decodedSegments = rawPathParam
    .split("/")
    .filter(Boolean)
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    });
  const cutIndex = decodedSegments.findIndex((segment) => segment === "合B");
  if (cutIndex < 0) {
    return null;
  }
  const trimmedPath = decodedSegments
    .slice(0, cutIndex + 1)
    .join("/");
  parsedUrl.searchParams.set("p", trimmedPath);
  return {
    fileName: codeMatched[1],
    downloadUrl: parsedUrl.toString(),
  };
}

export async function downloadLanAutoFile(task: LanAutoDownloadTask) {
  const response = await fetch(task.downloadUrl);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = task.fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
