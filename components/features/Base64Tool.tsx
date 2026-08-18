"use client";

import { useMemo, useState } from "react";
import {
  bytesToBase64,
  base64ToBytes,
  normalizeBase64Input,
  isValidBase64,
  encodeTextToBytes,
  decodeBytesToText,
} from "@/lib/client/codec";
import { copyText } from "@/lib/client/utils";
import FeaturePanel from "./FeaturePanel";

export default function Base64Tool({ isEN, onBack }: { isEN: boolean; onBack: () => void }) {
  const [b64Mode, setB64Mode] = useState<"encode" | "decode">("decode");
  const [b64Charset, setB64Charset] = useState("utf-8");
  const [b64Input, setB64Input] = useState("");
  const [b64Output, setB64Output] = useState<string | null>(null);

  const charsets = useMemo(
    () => [
      { label: "UTF-8", value: "utf-8" },
      { label: "GBK", value: "gbk" },
      { label: "GB18030", value: "gb18030" },
      { label: "Big5", value: "big5" },
      { label: "Shift_JIS", value: "shift_jis" },
      { label: "ISO-8859-1", value: "iso-8859-1" },
      { label: "Windows-1252", value: "windows-1252" },
    ],
    [],
  );

  function handleB64Convert(e: React.FormEvent) {
    e.preventDefault();
    const v = b64Input;
    if (!v) return;
    if (b64Mode === "encode") {
      const bytes = encodeTextToBytes(v, b64Charset);
      const out = bytesToBase64(bytes);
      setB64Output(out);
      return;
    }
    const normalized = normalizeBase64Input(v);
    if (!isValidBase64(normalized)) {
      setB64Output(isEN ? "Invalid base64" : "Base64 无效");
      return;
    }
    try {
      const bytes = base64ToBytes(normalized);
      const out = decodeBytesToText(bytes, b64Charset);
      setB64Output(out);
    } catch {
      setB64Output(isEN ? "Invalid base64" : "Base64 无效");
    }
  }

  async function handleB64Copy() {
    if (!b64Output) return;
    const text = b64Output;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else if (!copyText(text)) {
        return;
      }
    } catch {
      if (!copyText(text)) {
        return;
      }
    }
  }

  const formattedB64Output = useMemo(() => {
    if (!b64Output) return null;
    if (b64Mode !== "decode") return b64Output;
    try {
      const parsed = JSON.parse(b64Output);
      return JSON.stringify(parsed, null, 2);
    } catch {
      return b64Output;
    }
  }, [b64Output, b64Mode]);

  function handleBack() {
    setB64Input("");
    setB64Output(null);
    onBack();
  }

  return (
    <FeaturePanel isEN={isEN} title={isEN ? "Base64" : "Base64解析"} onBack={handleBack}>
      <p className="mt-2 text-xs text-muted-foreground">
        {isEN ? "Encode/decode text with selected charset." : "选择字符集进行编码或解码。"}
      </p>
      <form onSubmit={handleB64Convert} className="mt-3 space-y-2">
        <div className="flex items-center gap-2">
          <select
            value={b64Mode}
            onChange={(e) => setB64Mode(e.target.value as "encode" | "decode")}
            className="rounded-md border bg-background px-2 py-1 text-xs"
          >
            <option value="encode">{isEN ? "Encode" : "编码"}</option>
            <option value="decode">{isEN ? "Decode" : "解码"}</option>
          </select>
          <select
            value={b64Charset}
            onChange={(e) => setB64Charset(e.target.value)}
            className="rounded-md border bg-background px-2 py-1 text-xs"
          >
            {charsets.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <input
          value={b64Input}
          onChange={(e) => setB64Input(e.target.value)}
          placeholder={
            b64Mode === "encode"
              ? isEN
                ? "Enter text"
                : "请输入文本"
              : isEN
              ? "Enter Base64"
              : "请输入 Base64 字符串"
          }
          className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <div className="flex items-center gap-2">
          <button
            type="submit"
            className="inline-flex items-center rounded-md border px-3 py-1.5 text-xs hover:bg-accent"
          >
            {isEN ? "Convert" : "转换"}
          </button>
          {b64Output ? (
            <button
              type="button"
              onClick={handleB64Copy}
              className="inline-flex items-center rounded-md border px-2 py-1 text-xs hover:bg-accent"
            >
              {isEN ? "Copy" : "复制结果"}
            </button>
          ) : null}
        </div>
        {formattedB64Output ? (
          <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap break-words rounded-md border bg-background p-2 text-sm leading-relaxed">
            {formattedB64Output}
          </pre>
        ) : null}
      </form>
    </FeaturePanel>
  );
}
