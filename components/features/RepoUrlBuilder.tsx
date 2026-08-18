"use client";

import { useState } from "react";
import { copyText } from "@/lib/client/utils";
import FeaturePanel from "./FeaturePanel";

export default function RepoUrlBuilder({ isEN, onBack }: { isEN: boolean; onBack: () => void }) {
  const [repoInput, setRepoInput] = useState("");
  const [repoOutput, setRepoOutput] = useState<string | null>(null);
  const [repoCopied, setRepoCopied] = useState(false);

  function handleRepoBuild(e: React.FormEvent) {
    e.preventDefault();
    const name = repoInput.trim();
    if (!name) return;
    setRepoOutput(`https://github.com/webappbox/${name}.git`);
  }

  async function handleRepoCopy() {
    if (!repoOutput) return;
    let copiedOk = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(repoOutput);
        copiedOk = true;
      } else {
        copiedOk = copyText(repoOutput);
      }
    } catch {
      copiedOk = copyText(repoOutput);
    }
    if (!copiedOk) return;
    setRepoCopied(true);
    window.setTimeout(() => setRepoCopied(false), 2500);
  }

  function handleBack() {
    setRepoInput("");
    setRepoOutput(null);
    setRepoCopied(false);
    onBack();
  }

  return (
    <FeaturePanel isEN={isEN} title={isEN ? "GitHub URL" : "GitHub地址补齐"} onBack={handleBack}>
      <p className="mt-2 text-xs text-muted-foreground">
        {isEN
          ? "Input repo name and generate https://github.com/webappbox/{name}.git."
          : "输入仓库名，自动生成 https://github.com/webappbox/{name}.git"}
      </p>
      <form onSubmit={handleRepoBuild} className="mt-3 space-y-2">
        <input
          value={repoInput}
          onChange={(e) => setRepoInput(e.target.value)}
          placeholder={isEN ? "Enter repo name, e.g. Somnus" : "输入仓库名，例如 Somnus"}
          className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <div className="flex items-center gap-2">
          <button
            type="submit"
            className="inline-flex items-center rounded-md border px-3 py-1.5 text-xs hover:bg-accent"
          >
            {isEN ? "Generate" : "生成"}
          </button>
          {repoOutput ? (
            <button
              type="button"
              onClick={handleRepoCopy}
              className="inline-flex items-center rounded-md border px-2 py-1 text-xs hover:bg-accent"
            >
              {repoCopied ? (isEN ? "Copied" : "复制成功") : (isEN ? "Copy" : "复制")}
            </button>
          ) : null}
        </div>
        {repoOutput ? (
          <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap break-words rounded-md border bg-background p-2 text-sm leading-relaxed">
            {repoOutput}
          </pre>
        ) : null}
      </form>
    </FeaturePanel>
  );
}
