"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  extractLanMessageStatus,
  shouldSkipLanAutoDownloadByStatus,
  parseLanAutoDownloadTask,
  downloadLanAutoFile,
} from "@/lib/client/lanParse";
import FeaturePanel from "./FeaturePanel";

type LanMsg = { id: string; ts: number; method: "GET" | "POST"; msg: string; from: string };

export default function LanMessenger({ isEN, onBack }: { isEN: boolean; onBack: () => void }) {
  const [lanHost, setLanHost] = useState("192.168.201.30");
  const [lanPort, setLanPort] = useState("3000");
  const [lanMsg, setLanMsg] = useState("");
  const [lanFrom, setLanFrom] = useState("蒙帅帅");
  const [lanToken, setLanToken] = useState("lan-chat-token-2026");
  const [lanConfigOpen, setLanConfigOpen] = useState(false);
  const [lanSending, setLanSending] = useState(false);
  const [lanResp, setLanResp] = useState<string | null>(null);
  const [lanInbox, setLanInbox] = useState<LanMsg[]>([]);
  const [lanInboxBusy, setLanInboxBusy] = useState(false);
  const [lanAutoDownloadLogs, setLanAutoDownloadLogs] = useState<Record<string, string>>({});
  const lanKnownIdsRef = useRef<Set<string>>(new Set());
  const lanAutoDownloadedIdsRef = useRef<Set<string>>(new Set());
  const lanProcessingRef = useRef<Set<string>>(new Set());
  const lanClientIdRef = useRef<string>("");
  if (typeof window !== "undefined" && !lanClientIdRef.current) {
    let clientId = window.sessionStorage.getItem("lan-client-id");
    if (!clientId) {
      clientId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      window.sessionStorage.setItem("lan-client-id", clientId);
    }
    lanClientIdRef.current = clientId;
  }
  const [lanNotifyPermission, setLanNotifyPermission] = useState<"unsupported" | NotificationPermission>(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
    return Notification.permission;
  });

  async function handleLanSend(e: React.FormEvent) {
    e.preventDefault();
    setLanResp(null);
    const host = lanHost.trim();
    const port = Number.parseInt(lanPort.trim(), 10);
    const msg = lanMsg;
    const from = lanFrom.trim() || "gotyourfiles";
    const authToken = lanToken.trim();
    if (!host || !Number.isFinite(port) || !msg) return;
    setLanSending(true);
    try {
      const res = await fetch("/api/lan/send", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ host, port, msg, from, authToken }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok) {
        setLanResp(isEN ? "Sent" : "已发送");
      } else {
        const remoteStatus = data?.remoteStatus ? ` remote=${data.remoteStatus}` : "";
        const detail = data?.remoteData?.error ? ` ${String(data.remoteData.error)}` : "";
        const hint = data?.hint ? ` ${String(data.hint)}` : "";
        const code = data?.causeCode ? ` ${String(data.causeCode)}` : "";
        const extraDetail = data?.detail ? ` ${String(data.detail)}` : "";
        const hostPort = data?.host && data?.port ? ` ${String(data.host)}:${String(data.port)}` : "";
        setLanResp(
          (isEN ? "Failed: " : "失败：") +
            String(data?.error ?? res.status) +
            remoteStatus +
            detail +
            hint +
            code +
            extraDetail +
            hostPort
        );
      }
    } catch (err) {
      const m = err instanceof Error ? err.message : String(err);
      setLanResp((isEN ? "Error: " : "错误：") + m);
    } finally {
      setLanSending(false);
    }
  }

  const processLanIncomingMessage = useCallback(async (m: LanMsg) => {
    if (lanKnownIdsRef.current.has(m.id)) {
      return;
    }
    lanKnownIdsRef.current.add(m.id);
    setLanInbox((prev) => {
      const next = [...prev, m].sort((a, b) => a.ts - b.ts);
      return next.length > 100 ? next.slice(next.length - 100) : next;
    });
    if (typeof window !== "undefined" && "Notification" in window && lanNotifyPermission === "granted") {
      const title = isEN ? "New LAN message" : "新的局域网消息";
      const body = `${m.from || (isEN ? "unknown" : "未知")}: ${m.msg}`;
      new Notification(title, { body, tag: `lan-${m.id}` });
    }
    if (lanAutoDownloadedIdsRef.current.has(m.id)) {
      return;
    }
    const isLocalHost =
      typeof window !== "undefined" &&
      (window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1" ||
        window.location.hostname === "[::1]");
    if (!isLocalHost) {
      setLanAutoDownloadLogs((prev) => ({
        ...prev,
        [m.id]: isEN ? "Auto download: not host machine" : "自动下载：非本机，跳过",
      }));
      return;
    }
    if (lanProcessingRef.current.has(m.id)) {
      return;
    }
    lanProcessingRef.current.add(m.id);
    try {
      const messageStatus = extractLanMessageStatus(m.msg);
      if (shouldSkipLanAutoDownloadByStatus(messageStatus)) {
        setLanAutoDownloadLogs((prev) => ({
          ...prev,
          [m.id]: (isEN ? "Auto download: skipped -> status " : "自动下载：已跳过 -> 状态 ") + messageStatus,
        }));
        return;
      }
      const task = parseLanAutoDownloadTask(m.msg);
      if (task) {
        try {
          const reserveRes = await fetch("/api/lan/inbox", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "try-reserve-download", messageId: m.id, clientId: lanClientIdRef.current }),
          });
          const reserveData = await reserveRes.json().catch(() => ({ reserved: false }));
          if (!reserveData.reserved) {
            setLanAutoDownloadLogs((prev) => ({
              ...prev,
              [m.id]: (isEN ? "Auto download: already handled by another device" : "自动下载：已被其他设备处理"),
            }));
            return;
          }
          setLanAutoDownloadLogs((prev) => ({
            ...prev,
            [m.id]: isEN ? "Auto download: downloading..." : "自动下载：下载中...",
          }));
          await downloadLanAutoFile(task);
          lanAutoDownloadedIdsRef.current.add(m.id);
          setLanAutoDownloadLogs((prev) => ({
            ...prev,
            [m.id]: (isEN ? "Auto download: success -> " : "自动下载：成功 -> ") + task.fileName,
          }));
          setLanResp((isEN ? "Auto downloaded: " : "已自动下载：") + task.fileName);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          setLanAutoDownloadLogs((prev) => ({
            ...prev,
            [m.id]: (isEN ? "Auto download: failed -> " : "自动下载：失败 -> ") + message,
          }));
          setLanResp((isEN ? "Auto download failed: " : "自动下载失败：") + message);
        }
        return;
      }
      setLanAutoDownloadLogs((prev) => ({
        ...prev,
        [m.id]: isEN ? "Auto download: rule not matched" : "自动下载：规则未匹配",
      }));
    } finally {
      lanProcessingRef.current.delete(m.id);
    }
  }, [isEN, lanNotifyPermission]);

  const fetchInbox = useCallback(async () => {
    setLanInboxBusy(true);
    try {
      const res = await fetch("/api/lan/inbox");
      const data = await res.json().catch(() => null);
      const list = Array.isArray(data?.messages) ? data.messages as LanMsg[] : [];
      const serverDownloaded = Array.isArray(data?.autoDownloadedIds) ? data.autoDownloadedIds as string[] : [];
      for (const id of serverDownloaded) {
        lanAutoDownloadedIdsRef.current.add(id);
      }
      for (const m of list) {
        lanKnownIdsRef.current.add(m.id);
      }
      setLanInbox(list);
    } finally {
      setLanInboxBusy(false);
    }
  }, []);

  const handleLanNotifyAction = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setLanNotifyPermission("unsupported");
      setLanResp(isEN ? "Notification is not supported." : "当前浏览器不支持通知。");
      return;
    }
    if (Notification.permission === "granted") {
      setLanNotifyPermission("granted");
      new Notification(isEN ? "LAN notification test" : "局域网通知测试", {
        body: isEN ? "Notification is enabled." : "通知已开启。",
        tag: "lan-notify-test",
      });
      setLanResp(isEN ? "Notification test sent." : "已发送测试通知。");
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      setLanNotifyPermission(permission);
      if (permission === "granted") {
        new Notification(isEN ? "LAN notification enabled" : "局域网通知已开启", {
          body: isEN ? "You will now receive inbox alerts." : "后续收件箱新消息会弹出提醒。",
          tag: "lan-notify-enabled",
        });
        setLanResp(isEN ? "Notification enabled." : "通知已开启。");
      } else if (permission === "denied") {
        setLanResp(isEN ? "Notification denied in browser settings." : "通知已被浏览器阻止。");
      } else {
        setLanResp(isEN ? "Notification permission not granted." : "通知权限未授予。");
      }
    } catch {
      setLanResp(isEN ? "Failed to request notification permission." : "请求通知权限失败。");
    }
  }, [isEN]);

  const clearInbox = useCallback(async () => {
    setLanInboxBusy(true);
    try {
      await fetch("/api/lan/inbox", { method: "DELETE" });
      lanKnownIdsRef.current = new Set();
      lanAutoDownloadedIdsRef.current = new Set();
      lanProcessingRef.current = new Set();
      setLanAutoDownloadLogs({});
      setLanInbox([]);
    } finally {
      setLanInboxBusy(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setLanNotifyPermission(Notification.permission);
    } else {
      setLanNotifyPermission("unsupported");
    }
    fetchInbox();
    const source = new EventSource("/api/lan/stream");
    source.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as { type?: string; message?: LanMsg };
        if (payload?.type === "message" && payload.message?.id) {
          processLanIncomingMessage(payload.message);
        }
        if (payload?.type === "clear") {
          lanKnownIdsRef.current = new Set();
          lanAutoDownloadedIdsRef.current = new Set();
          setLanAutoDownloadLogs({});
          setLanInbox([]);
        }
      } catch {}
    };
    return () => {
      source.close();
    };
  }, [fetchInbox, processLanIncomingMessage]);

  function handleBack() {
    setLanResp(null);
    setLanConfigOpen(false);
    onBack();
  }

  return (
    <FeaturePanel isEN={isEN} title={isEN ? "LAN Message" : "局域网消息"} onBack={handleBack}>
      <p className="mt-2 text-xs text-muted-foreground">
        {isEN ? "Send message to a LAN IP via HTTP." : "通过 HTTP 向同一局域网 IP 发送消息。"}
      </p>
      <form onSubmit={handleLanSend} className="mt-3 space-y-2">
        <input
          value={lanMsg}
          onChange={(e) => setLanMsg(e.target.value)}
          placeholder={isEN ? "Message" : "消息内容"}
          className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <div className="rounded-md border p-2">
          <button
            type="button"
            onClick={() => setLanConfigOpen((v) => !v)}
            className="inline-flex items-center rounded-md border px-2 py-1 text-xs hover:bg-accent"
          >
            {lanConfigOpen
              ? (isEN ? "Hide Config" : "收起配置")
              : (isEN ? "Edit Config" : "查看/编辑配置")}
          </button>
          {lanConfigOpen ? (
            <div className="mt-2 space-y-2">
              <input
                value={lanHost}
                onChange={(e) => setLanHost(e.target.value)}
                placeholder={isEN ? "Host, e.g. 192.168.1.2" : "主机，如 192.168.1.2"}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <input
                value={lanPort}
                onChange={(e) => setLanPort(e.target.value)}
                placeholder={isEN ? "Port, e.g. 3000" : "端口，如 3000"}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <input
                value={lanFrom}
                onChange={(e) => setLanFrom(e.target.value)}
                placeholder={isEN ? "From, e.g. gotyourfiles" : "发送方标识，如 gotyourfiles"}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <input
                value={lanToken}
                onChange={(e) => setLanToken(e.target.value)}
                placeholder={isEN ? "Auth token" : "鉴权 token"}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={lanSending}
            className="inline-flex items-center rounded-md border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-50"
          >
            {lanSending ? (isEN ? "Sending..." : "发送中...") : (isEN ? "Send" : "发送")}
          </button>
          {lanResp ? <span className="text-sm">{lanResp}</span> : null}
        </div>
      </form>
      <div className="mt-4">
        <div className="flex items-center justify-between">
          <div className="text-sm font-medium">{isEN ? "Inbox" : "收件箱"}</div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLanNotifyAction}
              className="inline-flex items-center rounded-md border px-2 py-1 text-xs hover:bg-accent"
            >
              {lanNotifyPermission === "granted" ? (isEN ? "Test Alert" : "测试提醒") : (isEN ? "Enable Alert" : "开启提醒")}
            </button>
            <button
              type="button"
              onClick={fetchInbox}
              disabled={lanInboxBusy}
              className="inline-flex items-center rounded-md border px-2 py-1 text-xs hover:bg-accent disabled:opacity-50"
            >
              {isEN ? "Refresh" : "刷新"}
            </button>
            <button
              type="button"
              onClick={clearInbox}
              disabled={lanInboxBusy}
              className="inline-flex items-center rounded-md border px-2 py-1 text-xs hover:bg-accent disabled:opacity-50"
            >
              {isEN ? "Clear" : "清空"}
            </button>
          </div>
        </div>
        <div className="mt-1 text-[11px] text-muted-foreground">
          {lanNotifyPermission === "granted"
            ? (isEN ? "Alert status: enabled" : "提醒状态：已开启")
            : lanNotifyPermission === "denied"
              ? (isEN ? "Alert status: blocked by browser" : "提醒状态：被浏览器阻止")
              : lanNotifyPermission === "unsupported"
                ? (isEN ? "Alert status: unsupported in browser" : "提醒状态：当前浏览器不支持")
                : (isEN ? "Alert status: not granted" : "提醒状态：未授权")}
        </div>
        <div className="mt-2 h-56 overflow-y-auto rounded-md border">
          {lanInbox.length === 0 ? (
            <div className="p-3 text-xs text-muted-foreground">{isEN ? "Empty" : "暂无消息"}</div>
          ) : (
            <ul className="space-y-2 p-2">
              {lanInbox
                .slice()
                .reverse()
                .map((m) => (
                  <li key={m.id} className="rounded-md border bg-accent/30 p-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-muted-foreground">{new Date(m.ts).toLocaleString()}</span>
                      <span className="rounded-md border bg-background px-1.5 py-0.5 text-[10px] leading-none">{m.method}</span>
                      <span className="ml-auto max-w-[40%] truncate rounded-md border bg-background px-1.5 py-0.5 text-[10px] leading-none text-muted-foreground">
                        {m.from || (isEN ? "unknown" : "未知")}
                      </span>
                    </div>
                    <div className="mt-2 break-all rounded-md bg-background px-2 py-1.5 text-sm leading-relaxed">{m.msg}</div>
                    <div className="mt-1 break-all text-[11px] text-muted-foreground">
                      {lanAutoDownloadLogs[m.id] ?? (isEN ? "Auto download: pending check" : "自动下载：待检测")}
                    </div>
                  </li>
                ))}
            </ul>
          )}
        </div>
      </div>
    </FeaturePanel>
  );
}
