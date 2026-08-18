"use client";

import { useState } from "react";
import {
  tryParseJsonText,
  normalizeEscapedValue,
  decodeEscapedText,
  parseUrlJsonParam,
} from "@/lib/client/escape";
import { copyText } from "@/lib/client/utils";
import FeaturePanel from "./FeaturePanel";

export default function EscapeDecoder({ isEN, onBack }: { isEN: boolean; onBack: () => void }) {
  const [escapeInput, setEscapeInput] = useState("");
  const [escapeOutput, setEscapeOutput] = useState<string | null>(null);

  function handleEscapeDecode(e: React.FormEvent) {
    e.preventDefault();
    const raw = escapeInput.trim();
    if (!raw) return;
    const parsedInput = tryParseJsonText(raw);
    if (parsedInput !== null) {
      const normalized = normalizeEscapedValue(parsedInput);
      setEscapeOutput(JSON.stringify(normalized, null, 2));
      return;
    }
    const decoded = decodeEscapedText(raw);
    if (!decoded.includes("://")) {
      const eqIndex = decoded.indexOf("=");
      if (eqIndex > 0) {
        const key = decoded.slice(0, eqIndex).trim();
        const valuePart = decoded.slice(eqIndex + 1).trim();
        if (/^[A-Za-z0-9_]+$/.test(key)) {
          const valueDecoded = decodeEscapedText(valuePart);
          if (/^\s*[\{\[]/.test(valueDecoded)) {
            const parsed = tryParseJsonText(valueDecoded);
            if (parsed !== null) {
              setEscapeOutput(`${key}=\n${JSON.stringify(normalizeEscapedValue(parsed), null, 2)}`);
              return;
            }
          }
        }
      }
    }
    const urlParsed = parseUrlJsonParam(decoded);
    if (urlParsed) {
      setEscapeOutput(`${urlParsed.url}\n\n${JSON.stringify(urlParsed.params, null, 2)}`);
      return;
    }
    setEscapeOutput(decoded);
  }

  async function handleEscapeCopy() {
    if (!escapeOutput) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(escapeOutput);
      } else {
        copyText(escapeOutput);
      }
    } catch {
      copyText(escapeOutput);
    }
  }

  function handleBack() {
    setEscapeInput("");
    setEscapeOutput(null);
    onBack();
  }

  return (
    <FeaturePanel isEN={isEN} title={isEN ? "Escape Decode" : "转义还原"} onBack={handleBack}>
      <p className="mt-2 text-xs text-muted-foreground">
        {isEN
          ? "Paste JSON or URL text to decode escaped content and make it readable."
          : "粘贴 JSON 或链接文本，自动把转义内容还原成可读格式。"}
      </p>
      <form onSubmit={handleEscapeDecode} className="mt-3 space-y-2">
        <textarea
          value={escapeInput}
          onChange={(e) => setEscapeInput(e.target.value)}
          placeholder={
            isEN
              ? "Paste escaped JSON or URL text"
              : "粘贴带转义的 JSON 或链接文本"
          }
          rows={8}
          className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <div className="flex items-center gap-2">
          <button
            type="submit"
            className="inline-flex items-center rounded-md border px-3 py-1.5 text-xs hover:bg-accent"
          >
            {isEN ? "Decode" : "还原"}
          </button>
          {escapeOutput ? (
            <button
              type="button"
              onClick={handleEscapeCopy}
              className="inline-flex items-center rounded-md border px-2 py-1 text-xs hover:bg-accent"
            >
              {isEN ? "Copy" : "复制结果"}
            </button>
          ) : null}
        </div>
        {escapeOutput ? (
          <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap break-words rounded-md border bg-background p-2 text-sm leading-relaxed">
            {escapeOutput}
          </pre>
        ) : null}
      </form>
    </FeaturePanel>
  );
}
