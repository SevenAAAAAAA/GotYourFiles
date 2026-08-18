import "server-only";
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { shouldIgnoreDirectoryEntry } from "@/lib/serverData";

export type DirectoryEntry = {
  name: string;
  type: "folder" | "file";
  sizeBytes: number | null;
  modifiedAt: string;
};

/** 缓存 TTL：目录内容在 30 秒内不重复读取。 */
const CACHE_TTL_MS = 30_000;
const CACHE_MAX_ENTRIES = 200;

type CacheItem = {
  /** 缓存键：目录路径 + 目录自身 mtime（目录增删改名会变；内容修改不变，靠 TTL 兜底）。 */
  key: string;
  entries: DirectoryEntry[];
  cachedAt: number;
};

const cache = new Map<string, CacheItem>();

/**
 * 读取目录条目（文件夹在前、按名称排序），带短 TTL + 目录 mtime 双重缓存。
 * 目录不存在或不可读时抛出异常，由调用方处理。
 */
export async function listDirectoryEntries(browsingPath: string): Promise<DirectoryEntry[]> {
  const dirStats = await stat(browsingPath);
  const cacheKey = `${browsingPath}:${dirStats.mtimeMs}`;

  const hit = cache.get(browsingPath);
  if (hit && hit.key === cacheKey && Date.now() - hit.cachedAt < CACHE_TTL_MS) {
    return hit.entries;
  }

  const dirents = await readdir(browsingPath, { withFileTypes: true });
  const visibleDirents = dirents.filter((entry) => !shouldIgnoreDirectoryEntry(entry.name));

  const entries: DirectoryEntry[] = await Promise.all(
    visibleDirents.map(async (entry) => {
      const entryPath = path.join(browsingPath, entry.name);
      const entryStats = await stat(entryPath);
      return {
        name: entry.name,
        type: (entry.isDirectory() ? "folder" : "file") as "folder" | "file",
        sizeBytes: entry.isFile() ? entryStats.size : null,
        modifiedAt: entryStats.mtime.toISOString(),
      };
    }),
  );

  entries.sort((a, b) => {
    if (a.type !== b.type) {
      return a.type === "folder" ? -1 : 1;
    }
    return a.name.localeCompare(b.name);
  });

  cache.set(browsingPath, { key: cacheKey, entries, cachedAt: Date.now() });
  if (cache.size > CACHE_MAX_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
    }
  }

  return entries;
}
