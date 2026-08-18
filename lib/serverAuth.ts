import "server-only";
import { isLanIp } from "@/lib/outboundGuard";

type HeaderReader = { get(name: string): string | null };

const LOOPBACK_IPS = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

/**
 * 从请求头提取客户端 IP：
 * - x-real-ip 优先（受信反向代理设置）；
 * - 其次 x-forwarded-for 首值。Next.js 在 Node 自托管下会把 TCP 对端 IP
 *   自动填入 x-forwarded-for（base-server.js 中客户端未提供该头时才填充），
 *   所以正常请求下它就是真实对端 IP。
 *
 * 已知局限：客户端可以伪造 x-forwarded-for 冒充本机。该判断用于挡住
 * 浏览器/常规请求与管理误触；管理接口的真正保护是"仅本机可访问"
 * （即本判断本身），公网部署请务必在反代层设置可信的 x-real-ip。
 */
export function extractClientIp(headers: HeaderReader): string | null {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }
  const xForwardedFor = headers.get("x-forwarded-for");
  if (xForwardedFor) {
    return xForwardedFor.split(",")[0]?.trim() || null;
  }
  return null;
}

export function isLocalhostIp(ip: string | null | undefined): boolean {
  return !!ip && LOOPBACK_IPS.has(ip);
}

/** 请求是否来自本机（localhost）。API 路由传 request.headers，Server Component 传 await headers()。 */
export function isLocalRequest(headers: HeaderReader): boolean {
  return isLocalhostIp(extractClientIp(headers));
}

/** 请求来源是否属于局域网（回环或 RFC1918 私网）。用于"纯局域网使用"场景下限制对外功能接口。 */
export function isLanRequest(headers: HeaderReader): boolean {
  const ip = extractClientIp(headers);
  return !!ip && isLanIp(ip);
}
