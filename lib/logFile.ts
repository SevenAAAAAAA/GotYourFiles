import { stat, rename, appendFile } from "node:fs/promises";

/** 单个日志文件超过该大小（5MB）后自动转存为 <file>.1，防止无限增长。 */
const MAX_LOG_BYTES = 5 * 1024 * 1024;

/**
 * 追加一行日志，文件过大时先轮转。
 * 轮转失败或文件不存在时静默降级为直接追加。
 */
export async function appendLogLine(filePath: string, line: string): Promise<void> {
  try {
    const fileStats = await stat(filePath);
    if (fileStats.size > MAX_LOG_BYTES) {
      await rename(filePath, `${filePath}.1`).catch(() => {});
    }
  } catch {}
  await appendFile(filePath, line, "utf8");
}
