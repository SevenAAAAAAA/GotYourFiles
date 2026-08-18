"use client";

import { useMemo, useState } from "react";
import { getCookie, setCookie, copyText } from "@/lib/client/utils";
import FeaturePanel from "./FeaturePanel";

export default function DomainGenerator({ isEN, onBack }: { isEN: boolean; onBack: () => void }) {
  const [input, setInput] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [last, setLast] = useState<string | null>(() => {
    try {
      const fromCookie = getCookie("domainGenLast");
      if (fromCookie) return fromCookie;
      return typeof window !== "undefined" ? window.localStorage.getItem("domainGenLast") : null;
    } catch {
      return null;
    }
  });

  const baseDomains = useMemo(() => [
    "xtools.top",
    "soulmater.top",
    "doubleskill.top",
    "rampagee.top",
    "nebulabyte.top",
    "codefusion.top"
  ], []);

  function nextIndex(current: number) {
    const len = baseDomains.length;
    return len === 0 ? 0 : (current + 1) % len;
  }

  function parseIndex(v: string | null) {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
  }

  function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    const sub = input.trim().toLowerCase();
    if (!sub) return;
    const idx = parseIndex(typeof window !== "undefined" ? window.localStorage.getItem("domainGenIndex") : "0");
    const base = baseDomains[idx % baseDomains.length];
    const domain = `${sub}.${base}`;
    setResult(domain);
    try {
      window.localStorage.setItem("domainGenIndex", String(nextIndex(idx)));
    } catch {}
  }

  async function handleCopy() {
    if (!result) return;
    const text = result;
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
    setLast(text);
    try {
      window.localStorage.setItem("domainGenLast", text);
    } catch {}
    try {
      setCookie("domainGenLast", text, 3650);
    } catch {}
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  }

  function handleBack() {
    setInput("");
    setResult(null);
    setCopied(false);
    onBack();
  }

  return (
    <FeaturePanel isEN={isEN} title={isEN ? "Generate Domain" : "生成域名"} onBack={handleBack}>
      <div className="mt-2 text-xs">
        <span className="text-muted-foreground">{isEN ? "Last:" : "上次生成："}</span>
        <span className="ml-1 font-mono">{last ?? (isEN ? "—" : "—")}</span>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {isEN
          ? "Enter a subdomain; rotates through preset bases in order."
          : "输入三级域名；按预设二级域名顺序循环输出。"}
      </p>
      <form onSubmit={handleGenerate} className="mt-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={isEN ? "Enter third-level name" : "请输入三级域名字符串"}
          className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <div className="mt-2 flex items-center gap-2">
          <button
            type="submit"
            className="inline-flex items-center rounded-md border px-3 py-1.5 text-xs hover:bg-accent"
          >
            {isEN ? "Generate" : "生成"}
          </button>
          {result ? (
            <>
              <span className="text-sm font-mono">{result}</span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center rounded-md border px-2 py-1 text-xs hover:bg-accent"
              >
                {copied ? (isEN ? "Copied" : "已复制") : (isEN ? "Copy" : "复制")}
              </button>
            </>
          ) : null}
        </div>
      </form>
    </FeaturePanel>
  );
}
