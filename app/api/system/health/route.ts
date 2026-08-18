import { existsSync } from "node:fs";
import { isLanRequest } from "@/lib/serverAuth";
import { getProjectsEn, getProjectsZh } from "@/lib/serverData";

export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!isLanRequest(request.headers)) {
    return Response.json({ ok: false, error: "not_in_lan" }, { status: 403 });
  }

  const projects = [...getProjectsZh(), ...getProjectsEn()];
  const seen = new Set<string>();
  const items = projects
    .filter((project) => {
      if (seen.has(project.id)) return false;
      seen.add(project.id);
      return true;
    })
    .map((project) => ({
      id: project.id,
      title: project.title,
      link: project.link,
      exists: existsSync(project.link),
    }));

  const missing = items.filter((item) => !item.exists);
  return Response.json({
    ok: true,
    projectCount: items.length,
    missingCount: missing.length,
    projects: items,
  });
}
