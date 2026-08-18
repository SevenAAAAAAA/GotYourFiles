import { NextRequest } from "next/server";
import { getProjectConfig, setProjectConfig, type ProjectDataConfig } from "@/lib/projectConfigLoader";
import { isLocalRequest } from "@/lib/serverAuth";

/**
 * 配置读写仅限本机（localhost）访问：
 * - 依据对端 IP（x-real-ip / x-forwarded-for 首值）判断，不再信任可伪造的 Host 头；
 * - 非本机一律 403（UI 上同时隐藏入口，双保险）。
 * 详见 lib/serverAuth.ts 的说明。
 */
function forbidden() {
  return Response.json(
    {
      error: "此接口仅允许在运行服务器的本机（localhost）访问。",
      code: "LOCALHOST_ONLY",
    },
    { status: 403 },
  );
}

export async function GET(request: NextRequest) {
  if (!isLocalRequest(request.headers)) {
    return forbidden();
  }
  const config = getProjectConfig();
  return Response.json(config);
}

export async function POST(request: NextRequest) {
  if (!isLocalRequest(request.headers)) {
    return forbidden();
  }
  try {
    const body = (await request.json()) as ProjectDataConfig;
    if (!body || typeof body !== "object") {
      return Response.json({ error: "Invalid config data" }, { status: 400 });
    }
    if (!Array.isArray(body.projectsZh) || !Array.isArray(body.projectsEn)) {
      return Response.json({ error: "projectsZh and projectsEn must be arrays" }, { status: 400 });
    }
    setProjectConfig(body);
    return Response.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return Response.json({ error: message }, { status: 500 });
  }
}
