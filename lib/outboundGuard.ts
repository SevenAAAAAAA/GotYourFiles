import "server-only";
import { lookup } from "node:dns/promises";
import net from "node:net";

// ================= 出站目标 IP 分类（SSRF 防护） =================

type IpClass = "loopback" | "private" | "link-local" | "public" | "invalid";

function classifyIpv4(ip: string): IpClass {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return "invalid";
  }
  const [a, b] = parts;
  if (a === 0) return "invalid"; // 0.0.0.0/8
  if (a === 127) return "loopback"; // 127.0.0.0/8
  if (a === 10) return "private"; // 10.0.0.0/8
  if (a === 172 && b >= 16 && b <= 31) return "private"; // 172.16.0.0/12
  if (a === 192 && b === 168) return "private"; // 192.168.0.0/16
  if (a === 169 && b === 254) return "link-local"; // 169.254.0.0/16（含云元数据 169.254.169.254）
  return "public";
}

function classifyIpv6(ip: string): IpClass {
  const lower = ip.toLowerCase();
  if (lower === "::1" || lower === "::ffff:127.0.0.1") return "loopback";
  if (lower.startsWith("::ffff:")) return classifyIpv4(lower.slice("::ffff:".length)); // IPv4-mapped
  if (lower.startsWith("fe80")) return "link-local"; // fe80::/10
  if (lower.startsWith("fc") || lower.startsWith("fd")) return "private"; // fc00::/7 ULA
  return "public";
}

export function classifyIp(ip: string): IpClass {
  const clean = ip.trim().replace(/^\[|\]$/g, "").toLowerCase();
  const family = net.isIP(clean);
  if (family === 4) return classifyIpv4(clean);
  if (family === 6) return classifyIpv6(clean);
  return "invalid";
}

/** 是否禁止出站访问该 IP（SSRF 黑名单：回环/私网/链路本地/无法识别）。 */
export function isBlockedIp(ip: string): boolean {
  const cls = classifyIp(ip);
  return cls === "loopback" || cls === "private" || cls === "link-local" || cls === "invalid";
}

/** 是否属于"局域网目标"（回环或 RFC1918 私网），用于 LAN 消息发送的目标校验。 */
export function isLanIp(ip: string): boolean {
  const cls = classifyIp(ip);
  return cls === "loopback" || cls === "private";
}

const ALLOW_PRIVATE_CRAWL = process.env.ALLOW_PRIVATE_CRAWL === "1";

/**
 * 校验一个出站 URL 目标是否允许访问（防 SSRF）。
 * 默认拒绝回环/私网/链路本地地址（含 DNS 解析后的地址，防 DNS rebinding）；
 * 设置 ALLOW_PRIVATE_CRAWL=1 可放行（例如抓取内网图片时）。
 * @returns null 表示允许；否则返回拒绝原因。
 */
export async function assertSafeOutboundUrl(rawUrl: string): Promise<string | null> {
  if (ALLOW_PRIVATE_CRAWL) {
    return null;
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return "invalid URL";
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return "unsupported protocol";
  }
  const hostname = parsed.hostname;
  if (net.isIP(hostname)) {
    return isBlockedIp(hostname) ? "target is a private/internal address" : null;
  }
  try {
    const addresses = await lookup(hostname, { all: true, verbatim: true });
    if (addresses.length === 0) {
      return "target host not resolved";
    }
    if (addresses.some((a) => isBlockedIp(a.address))) {
      return "target resolves to a private/internal address";
    }
    return null;
  } catch {
    return "target host not resolved";
  }
}

/**
 * 校验一个 LAN 消息目标 host（IP 或域名）是否允许发送（必须是回环或 RFC1918 私网）。
 * @returns null 表示允许；否则返回拒绝原因。
 */
export async function assertLanTarget(host: string): Promise<string | null> {
  const clean = host.trim().replace(/^\[|\]$/g, "");
  if (!clean) {
    return "empty host";
  }
  if (net.isIP(clean)) {
    return isLanIp(clean) ? null : "target must be a LAN address";
  }
  try {
    const addresses = await lookup(clean, { all: true, verbatim: true });
    if (addresses.length === 0) {
      return "target host not resolved";
    }
    if (!addresses.every((a) => isLanIp(a.address))) {
      return "target must be a LAN address";
    }
    return null;
  } catch {
    return "target host not resolved";
  }
}
