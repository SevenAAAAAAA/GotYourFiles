"use client";

import { ChevronLeft } from "lucide-react";

type FeaturePanelProps = {
  isEN: boolean;
  title: string;
  onBack: () => void;
  children: React.ReactNode;
};

export default function FeaturePanel({ isEN, title, onBack, children }: FeaturePanelProps) {
  return (
    <div className="mt-3 max-h-[78dvh] overflow-y-auto rounded-md border p-3 [WebkitOverflowScrolling:touch]">
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="inline-flex items-center rounded-md border px-2 py-1 text-xs hover:bg-accent"
          aria-label={isEN ? "Back" : "返回"}
          title={isEN ? "Back" : "返回"}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="text-sm font-medium">{title}</div>
        <div className="w-6" />
      </div>
      {children}
    </div>
  );
}
