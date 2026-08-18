export const runtime = "nodejs";

import { isLanRequest } from "@/lib/serverAuth";

export async function GET(request: Request) {
  if (!isLanRequest(request.headers)) {
    return Response.json({ ok: false, error: "not_in_lan" }, { status: 403 });
  }
  const { listMessages, getAutoDownloadedIds } = await import("../../../../lib/lanStore");
  const messages = listMessages();
  const autoDownloadedIds = getAutoDownloadedIds();
  return Response.json({ ok: true, messages, autoDownloadedIds });
}

export async function POST(request: Request) {
  if (!isLanRequest(request.headers)) {
    return Response.json({ ok: false, error: "not_in_lan" }, { status: 403 });
  }
  const { tryReserveAutoDownload } = await import("../../../../lib/lanStore");
  try {
    const body = (await request.json().catch(() => null)) as { action?: string; messageId?: string; clientId?: string } | null;
    if (body?.action === "try-reserve-download" && typeof body.messageId === "string") {
      const result = tryReserveAutoDownload(body.messageId, body.clientId);
      return Response.json({ ok: true, ...result });
    }
    return Response.json({ ok: false, error: "Invalid action" }, { status: 400 });
  } catch {
    return Response.json({ ok: false, error: "Invalid request" }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  if (!isLanRequest(request.headers)) {
    return Response.json({ ok: false, error: "not_in_lan" }, { status: 403 });
  }
  const { clearMessages } = await import("../../../../lib/lanStore");
  clearMessages();
  return Response.json({ ok: true });
}
