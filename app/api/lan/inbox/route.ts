export const runtime = "nodejs";

import { isLanRequest } from "@/lib/serverAuth";

export async function GET(request: Request) {
  if (!isLanRequest(request.headers)) {
    return Response.json({ ok: false, error: "not_in_lan" }, { status: 403 });
  }
  const { listMessages } = await import("../../../../lib/lanStore");
  const messages = listMessages();
  return Response.json({ ok: true, messages });
}

export async function DELETE(request: Request) {
  if (!isLanRequest(request.headers)) {
    return Response.json({ ok: false, error: "not_in_lan" }, { status: 403 });
  }
  const { clearMessages } = await import("../../../../lib/lanStore");
  clearMessages();
  return Response.json({ ok: true });
}
