"use client";

import { useEffect, useMemo, useState } from "react";
import {
  FlowConfigFormModel,
  FlowTemplateId,
  CloseVisiblePolicy,
  MissingAnimationFallback,
  ActionType,
  AfterPrimaryAction,
  ActionSource,
  FirstClickBehavior,
  HitAreaTargetType,
  FlowHitAreaForm,
  createDefaultFlowConfigForm,
  generateFlowConfigFromForm,
  createHitArea,
  validateFlowConfigObject,
} from "@/lib/flowConfig";
import { copyText, saveBlob } from "@/lib/client/utils";
import { FileArchive } from "lucide-react";
import FeaturePanel from "./FeaturePanel";

export default function CompressWizard({ isEN, onBack }: { isEN: boolean; onBack: () => void }) {
  const [compressFiles, setCompressFiles] = useState<File[]>([]);
  const [compressStatus, setCompressStatus] = useState<'idle' | 'uploading' | 'compressing' | 'ready' | 'error'>('idle');
  const [compressResult, setCompressResult] = useState<{ cacheId: string; filename: string; fileCount: number; totalSize: number; createdAt: number } | null>(null);
  const [compressExpiryTime, setCompressExpiryTime] = useState<number | null>(null);
  const [currentTime, setCurrentTime] = useState(Date.now());
  const [compressError, setCompressError] = useState<string | null>(null);
  const [compressWizardStep, setCompressWizardStep] = useState<1 | 2 | 3 | 4>(1);
  const [zipFilename, setZipFilename] = useState('');
  const [flowConfigEditorOpen, setFlowConfigEditorOpen] = useState(false);
  const [flowConfigWizardStep, setFlowConfigWizardStep] = useState<1 | 2 | 3 | 4>(1);
  const [flowConfigForm, setFlowConfigForm] = useState<FlowConfigFormModel>(() => createDefaultFlowConfigForm());
  const [flowConfigConfigured, setFlowConfigConfigured] = useState(false);
  const [flowConfigErrors, setFlowConfigErrors] = useState<string[]>([]);
  const [flowConfigManualMode, setFlowConfigManualMode] = useState(false);
  const [flowConfigManualText, setFlowConfigManualText] = useState("");
  const [flowConfigManualError, setFlowConfigManualError] = useState<string | null>(null);

  const uploadedJsonFileNames = useMemo(
    () => Array.from(new Set(compressFiles.map((file) => file.name))),
    [compressFiles]
  );
  const autoFlowConfigObject = useMemo(
    () => generateFlowConfigFromForm(flowConfigForm),
    [flowConfigForm]
  );
  const autoFlowConfigText = useMemo(
    () => JSON.stringify(autoFlowConfigObject, null, 2),
    [autoFlowConfigObject]
  );
  const closeVisibleNodeIds = useMemo(
    () => Array.from(new Set(autoFlowConfigObject.nodes.map((node) => node.id))),
    [autoFlowConfigObject]
  );
  const flowConfigPreviewText = flowConfigManualMode ? flowConfigManualText : autoFlowConfigText;

  function markFlowConfigDirty() {
    setFlowConfigConfigured(false);
    setFlowConfigErrors([]);
    setFlowConfigManualError(null);
  }

  function updateFlowConfigForm(patch: Partial<FlowConfigFormModel>) {
    setFlowConfigForm((prev) => ({ ...prev, ...patch }));
    markFlowConfigDirty();
  }

  function applyTemplateDefaults(templateId: FlowTemplateId) {
    const defaults = createDefaultFlowConfigForm();
    if (templateId === "scenario1") {
      updateFlowConfigForm({
        ...defaults,
        templateId,
        nonTap: uploadedJsonFileNames[0] ?? "",
      });
      return;
    }
    if (templateId === "scenario2") {
      updateFlowConfigForm({
        ...defaults,
        templateId,
        tapLoop: uploadedJsonFileNames[0] ?? "",
      });
      return;
    }
    if (templateId === "scenario3") {
      updateFlowConfigForm({
        ...defaults,
        templateId,
        nonTap: uploadedJsonFileNames[0] ?? "",
        tapLoop: uploadedJsonFileNames[1] ?? uploadedJsonFileNames[0] ?? "",
      });
      return;
    }
    if (templateId === "scenario4" || templateId === "scenario5") {
      updateFlowConfigForm({
        ...defaults,
        templateId,
        nonTap1: uploadedJsonFileNames[0] ?? "",
        tapLoop1: uploadedJsonFileNames[1] ?? uploadedJsonFileNames[0] ?? "",
        nonTap2: uploadedJsonFileNames[2] ?? "",
        tapLoop2: uploadedJsonFileNames[3] ?? uploadedJsonFileNames[2] ?? "",
      });
      return;
    }
    if (templateId === "scenario6_front_rear") {
      updateFlowConfigForm({
        ...defaults,
        templateId,
        frontAnimation: uploadedJsonFileNames[0] ?? "",
        nonTap: uploadedJsonFileNames[1] ?? "",
        tapLoop: uploadedJsonFileNames[2] ?? uploadedJsonFileNames[1] ?? "",
        rearAnimation: uploadedJsonFileNames[3] ?? uploadedJsonFileNames[2] ?? "",
      });
      return;
    }
    if (templateId === "scenario7_runtime_link") {
      updateFlowConfigForm({
        ...defaults,
        templateId,
        actionSource: "promo_response",
        nonTap: uploadedJsonFileNames[0] ?? "",
        tapLoop: uploadedJsonFileNames[1] ?? uploadedJsonFileNames[0] ?? "",
      });
      return;
    }
    updateFlowConfigForm({
      ...defaults,
      templateId,
      tapLoop: uploadedJsonFileNames[0] ?? "",
    });
  }

  function addHitAreaItem() {
    const nextIndex = flowConfigForm.hitAreas.length + 1;
    const nextArea = createHitArea();
    nextArea.eventName = `tap_btn_${nextIndex}`;
    updateFlowConfigForm({
      hitAreas: [...flowConfigForm.hitAreas, nextArea],
    });
  }

  function removeHitAreaItem(id: string) {
    updateFlowConfigForm({
      hitAreas: flowConfigForm.hitAreas.filter((item) => item.id !== id),
    });
  }

  function updateHitAreaItem(id: string, patch: Partial<FlowHitAreaForm>) {
    updateFlowConfigForm({
      hitAreas: flowConfigForm.hitAreas.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    });
  }

  function getFlowConfigPayload() {
    if (flowConfigManualMode) {
      const text = flowConfigManualText.trim();
      if (!text) {
        return { payload: null, errors: [isEN ? "Advanced JSON cannot be empty" : "高级编辑 JSON 不能为空"] };
      }
      try {
        const parsed = JSON.parse(text);
        const errors = validateFlowConfigObject(parsed, uploadedJsonFileNames);
        return { payload: JSON.stringify(parsed), errors };
      } catch {
        return { payload: null, errors: [isEN ? "Advanced JSON is invalid" : "高级编辑 JSON 格式不合法"] };
      }
    }
    const errors = validateFlowConfigObject(autoFlowConfigObject, uploadedJsonFileNames);
    return { payload: JSON.stringify(autoFlowConfigObject), errors };
  }

  function filterJsonFiles(files: File[]) {
    const validFiles = files.filter((file) => file.name.toLowerCase().endsWith(".json"));
    const invalidCount = files.length - validFiles.length;
    return { validFiles, invalidCount };
  }

  function handleCompressDrop(e: React.DragEvent) {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      const { validFiles, invalidCount } = filterJsonFiles(files);
      if (invalidCount > 0) {
        setCompressError(
          isEN
            ? `Only JSON files are allowed. Skipped ${invalidCount} file(s).`
            : `仅支持 JSON 文件，已跳过 ${invalidCount} 个非 JSON 文件。`
        );
      } else {
        setCompressError(null);
      }
      if (validFiles.length > 0) {
        setCompressFiles(prevFiles => [...prevFiles, ...validFiles]);
        setFlowConfigConfigured(false);
      }
      setCompressStatus('idle');
    }
  }

  function handleCompressDragOver(e: React.DragEvent) {
    e.preventDefault();
  }

  function handleCompressFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      const { validFiles, invalidCount } = filterJsonFiles(files);
      if (invalidCount > 0) {
        setCompressError(
          isEN
            ? `Only JSON files are allowed. Skipped ${invalidCount} file(s).`
            : `仅支持 JSON 文件，已跳过 ${invalidCount} 个非 JSON 文件。`
        );
      } else {
        setCompressError(null);
      }
      if (validFiles.length > 0) {
        setCompressFiles(prevFiles => [...prevFiles, ...validFiles]);
        setFlowConfigConfigured(false);
      }
      setCompressStatus('idle');
    }
    // 重置input以便可以再次选择相同文件
    e.target.value = '';
  }

  async function handleCompressSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (compressFiles.length === 0) {
      setCompressError(isEN ? 'Please select files' : '请选择文件');
      return;
    }
    if (!flowConfigConfigured) {
      setCompressError(isEN ? "Please configure flowConfig first" : "请先配置 flowConfig");
      return;
    }

    setCompressStatus('uploading');
    setCompressError(null);

    try {
      const formData = new FormData();
      compressFiles.forEach(file => {
        formData.append('files', file);
      });

      // 添加自定义文件名（如果有）
      if (zipFilename.trim()) {
        formData.append('filename', zipFilename.trim());
      }

      // 添加flowConfig配置
      formData.append('addFlowConfig', 'true');
      const payload = getFlowConfigPayload();
      if (payload.errors.length > 0 || !payload.payload) {
        setFlowConfigErrors(payload.errors);
        setFlowConfigConfigured(false);
        setCompressStatus('error');
        setCompressError(isEN ? "flowConfig validation failed" : "flowConfig 校验失败");
        return;
      }
      formData.append('flowConfigContent', payload.payload);

      const response = await fetch('/api/compress', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || (isEN ? 'Compression failed' : '压缩失败'));
      }

      const result = await response.json();
      const resultWithTime = {
        ...result,
        createdAt: Date.now()
      };
      const now = Date.now();
      setCompressResult(resultWithTime);
      setCompressExpiryTime(now + 5 * 60 * 1000); // 5分钟后过期
      setCurrentTime(now); // 立即更新当前时间，确保倒计时从正确值开始
      setCompressStatus('ready');
    } catch (error) {
      setCompressStatus('error');
      setCompressError(error instanceof Error ? error.message : isEN ? 'Unknown error' : '未知错误');
    }
  }

  async function handleCompressDownload() {
    if (!compressResult) return;

    try {
      setCompressError(null);
      const response = await fetch(`/api/compress?id=${compressResult.cacheId}`);
      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        const detail =
          errorData?.error ||
          (isEN ? `HTTP ${response.status}` : `HTTP ${response.status}`);
        throw new Error(
          isEN
            ? `Download failed: ${detail}`
            : `下载失败：${detail}`
        );
      }

      const blob = await response.blob();
      if (blob.size === 0) {
        throw new Error(isEN ? "Downloaded file is empty" : "下载文件为空");
      }

      saveBlob(blob, compressResult.filename);
    } catch (error) {
      setCompressError(error instanceof Error ? error.message : isEN ? "Download failed" : "下载失败");
    }
  }

  function handleCompressReset() {
    setCompressFiles([]);
    setCompressStatus('idle');
    setCompressResult(null);
    setCompressExpiryTime(null);
    setCompressError(null);
    setCompressWizardStep(1);
    setFlowConfigConfigured(false);
    setFlowConfigErrors([]);
    setFlowConfigManualError(null);
    setFlowConfigEditorOpen(false);
    setFlowConfigWizardStep(1);
  }

  function handleSaveFlowConfig() {
    const payload = getFlowConfigPayload();
    if (payload.errors.length > 0) {
      setFlowConfigConfigured(false);
      setFlowConfigErrors(payload.errors);
      setCompressError(payload.errors[0] ?? (isEN ? "flowConfig invalid" : "flowConfig 不合法"));
      return;
    }
    setFlowConfigConfigured(true);
    setFlowConfigErrors([]);
    setFlowConfigEditorOpen(false);
    setCompressError(null);
  }

  useEffect(() => {
    if (!compressExpiryTime) {
      return;
    }

    const interval = setInterval(() => {
      const now = Date.now();
      setCurrentTime(now);

      if (compressExpiryTime && now >= compressExpiryTime) {
        setCompressStatus("idle");
        setCompressResult(null);
        setCompressExpiryTime(null);
        setCompressError(isEN ? "Compressed file has expired. Please compress again." : "压缩文件已过期，请重新压缩。");
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [compressExpiryTime, isEN]);

  function handleBack() {
    handleCompressReset();
    onBack();
  }

  return (
    <FeaturePanel isEN={isEN} title={isEN ? "Dynamic Popup File Compress" : "动态弹窗文件压缩"} onBack={handleBack}>
      <p className="mt-2 text-xs text-muted-foreground">
        {isEN
          ? "Complete steps in order: name zip, add files, configure flowConfig, then compress."
          : "按步骤完成：先填压缩包名，再加文件，再配置 flowConfig，最后压缩。"}
      </p>
      <div className="mt-2 flex items-center gap-1 overflow-x-auto text-[11px] [WebkitOverflowScrolling:touch]">
        {[
          isEN ? "1.Name" : "1.名称",
          isEN ? "2.Files" : "2.文件",
          isEN ? "3.flowConfig" : "3.flowConfig",
          isEN ? "4.Compress" : "4.压缩",
        ].map((label, idx) => {
          const step = (idx + 1) as 1 | 2 | 3 | 4;
          const active = compressWizardStep === step;
          const done = compressWizardStep > step;
          return (
            <div
              key={label}
              className={`min-w-[78px] shrink-0 rounded-md border px-2 py-1 text-center ${active ? "border-blue-500 text-blue-600" : done ? "border-green-500 text-green-600" : "text-muted-foreground"}`}
            >
              {label}
            </div>
          );
        })}
      </div>
      <form onSubmit={handleCompressSubmit} className="mt-3 space-y-3">
        {compressWizardStep === 1 && (
          <div className="rounded-md border bg-background p-3">
            <label className="mb-2 block text-xs font-medium">
              {isEN ? "ZIP file name (optional)" : "压缩包名称（可选）"}
            </label>
            <input
              type="text"
              value={zipFilename}
              onChange={(e) => setZipFilename(e.target.value)}
              placeholder={isEN ? "Enter custom file name" : "输入自定义文件名"}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              {isEN ? "Leave empty for automatic naming" : "留空使用自动生成的文件名"}
            </p>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => setCompressWizardStep(2)}
                className="inline-flex items-center rounded-md border px-3 py-1.5 text-xs hover:bg-accent"
              >
                {isEN ? "Next: Add Files" : "下一步：添加文件"}
              </button>
            </div>
          </div>
        )}

        {compressWizardStep === 2 && (
          <div className="space-y-3 rounded-md border bg-background p-3">
            <div
              onDrop={handleCompressDrop}
              onDragOver={handleCompressDragOver}
              className="flex min-h-[120px] w-full cursor-pointer flex-col items-center justify-center rounded-md border-2 border-dashed bg-background p-4 text-center transition-colors hover:bg-accent/50"
              onClick={() => document.getElementById('compress-file-input')?.click()}
            >
              <FileArchive className="mb-2 h-8 w-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {isEN ? "Drag files here or click to select" : "拖拽文件到此处或点击选择"}
              </p>
              <input
                id="compress-file-input"
                type="file"
                multiple
                onChange={handleCompressFileSelect}
                className="hidden"
                accept=".json,application/json"
              />
            </div>
            {compressFiles.length > 0 && (
              <div className="rounded-md border bg-background p-3">
                <div className="mb-2 text-xs font-medium">
                  {isEN ? "Selected files" : "已选文件"} ({compressFiles.length})
                </div>
                <div className="max-h-40 overflow-y-auto space-y-1">
                  {compressFiles.map((file, index) => (
                    <div key={index} className="flex items-center justify-between text-xs">
                      <span className="truncate" title={file.name}>{file.name}</span>
                      <span className="text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setCompressWizardStep(1)} className="inline-flex items-center rounded-md border px-3 py-1.5 text-xs hover:bg-accent">
                {isEN ? "Back" : "上一步"}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (compressFiles.length === 0) {
                    setCompressError(isEN ? "Please select files first" : "请先选择文件");
                    return;
                  }
                  setCompressError(null);
                  setCompressWizardStep(3);
                }}
                className="inline-flex items-center rounded-md border px-3 py-1.5 text-xs hover:bg-accent"
              >
                {isEN ? "Next: flowConfig" : "下一步：flowConfig"}
              </button>
            </div>
          </div>
        )}

        {compressWizardStep === 3 && (
          <div className="rounded-md border bg-background p-3 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-medium">
                {isEN ? "flowConfig" : "flowConfig 配置"}
              </div>
              <button
                type="button"
                onClick={() => {
                  setFlowConfigEditorOpen((prev) => {
                    const next = !prev;
                    if (next) setFlowConfigWizardStep(1);
                    return next;
                  });
                }}
                className="inline-flex items-center rounded-md border px-2 py-1 text-xs hover:bg-accent"
              >
                {flowConfigEditorOpen
                  ? (isEN ? "Close Config" : "关闭配置")
                  : (isEN ? "Configure flowConfig" : "配置 flowConfig")}
              </button>
            </div>
            <div className={`text-xs ${flowConfigConfigured ? "text-green-600" : "text-amber-600"}`}>
              {flowConfigConfigured
                ? (isEN ? "Configured and validated" : "已配置并通过校验")
                : (isEN ? "Not configured yet" : "尚未配置")}
            </div>
            {flowConfigEditorOpen && (
              <div className="flex items-center gap-1 overflow-x-auto text-[11px] [WebkitOverflowScrolling:touch]">
                {[
                  isEN ? "1.Basic" : "1.基础",
                  isEN ? "2.Anim" : "2.动画",
                  isEN ? "3.Action" : "3.动作",
                  isEN ? "4.JSON" : "4.JSON",
                ].map((label, idx) => {
                  const step = (idx + 1) as 1 | 2 | 3 | 4;
                  const active = flowConfigWizardStep === step;
                  const done = flowConfigWizardStep > step;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setFlowConfigWizardStep(step)}
                      className={`min-w-[78px] shrink-0 rounded-md border px-2 py-1 text-center ${active ? "border-blue-500 text-blue-600" : done ? "border-green-500 text-green-600" : "text-muted-foreground"}`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
            {flowConfigEditorOpen && (
              <div className="max-h-[55vh] space-y-3 overflow-y-auto pr-1 [WebkitOverflowScrolling:touch]">
                <div className="space-y-3">
                  {flowConfigWizardStep === 1 && (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="mb-1 block text-[11px] text-muted-foreground">
                            {isEN ? "Template" : "流程模板"}
                          </label>
                          <select
                            value={flowConfigForm.templateId}
                            onChange={(e) => applyTemplateDefaults(e.target.value as FlowTemplateId)}
                            className="w-full rounded-md border bg-background px-2 py-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <option value="scenario1">{isEN ? "Scenario1: display only" : "场景1：仅展示不可点"}</option>
                            <option value="scenario2">{isEN ? "Scenario2: interactive only" : "场景2：仅可点循环"}</option>
                            <option value="scenario3">{isEN ? "Scenario3: nonTap → tap" : "场景3：不可点 → 可点"}</option>
                            <option value="scenario4">{isEN ? "Scenario4: 2-seg click→B" : "场景4：两段点击进B段"}</option>
                            <option value="scenario5">{isEN ? "Scenario5: 2-seg full" : "场景5：两段完整流程"}</option>
                            <option value="scenario6_front_rear">{isEN ? "Scenario6: front/rear anim" : "场景6：前置+后置过渡动画"}</option>
                            <option value="scenario7_runtime_link">{isEN ? "Scenario7: runtime link" : "场景7：运行时动态获取link"}</option>
                            <option value="custom">{isEN ? "Custom" : "自定义"}</option>
                          </select>
                        </div>
                        <div className="flex items-end gap-2">
                          <label className="flex items-center gap-1 text-xs">
                            <input
                              type="checkbox"
                              checked={flowConfigManualMode}
                              onChange={(e) => {
                                setFlowConfigManualMode(e.target.checked);
                                markFlowConfigDirty();
                                if (e.target.checked) {
                                  setFlowConfigManualText(autoFlowConfigText);
                                }
                              }}
                            />
                            <span>{isEN ? "Advanced JSON edit" : "高级 JSON 编辑"}</span>
                          </label>
                        </div>
                      </div>

                      <div className="rounded-md border p-2 space-y-2">
                        <label className="flex items-center gap-1 text-xs">
                          <input
                            type="checkbox"
                            checked={flowConfigForm.enableCloseButton}
                            onChange={(e) => updateFlowConfigForm({ enableCloseButton: e.target.checked })}
                          />
                          <span>{isEN ? "Enable close button" : "启用关闭按钮"}</span>
                        </label>
                        {flowConfigForm.enableCloseButton && (
                          <div className="grid grid-cols-4 gap-1">
                            <input type="number" value={flowConfigForm.closeButtonFrame.x} onChange={(e) => updateFlowConfigForm({ closeButtonFrame: { ...flowConfigForm.closeButtonFrame, x: Number(e.target.value) } })} placeholder="x" className="rounded-md border px-2 py-1 text-xs" />
                            <input type="number" value={flowConfigForm.closeButtonFrame.y} onChange={(e) => updateFlowConfigForm({ closeButtonFrame: { ...flowConfigForm.closeButtonFrame, y: Number(e.target.value) } })} placeholder="y" className="rounded-md border px-2 py-1 text-xs" />
                            <input type="number" value={flowConfigForm.closeButtonFrame.w} onChange={(e) => updateFlowConfigForm({ closeButtonFrame: { ...flowConfigForm.closeButtonFrame, w: Number(e.target.value) } })} placeholder="w" className="rounded-md border px-2 py-1 text-xs" />
                            <input type="number" value={flowConfigForm.closeButtonFrame.h} onChange={(e) => updateFlowConfigForm({ closeButtonFrame: { ...flowConfigForm.closeButtonFrame, h: Number(e.target.value) } })} placeholder="h" className="rounded-md border px-2 py-1 text-xs" />
                          </div>
                        )}
                        <select
                          value={flowConfigForm.closeVisiblePolicy}
                          onChange={(e) => updateFlowConfigForm({ closeVisiblePolicy: e.target.value as CloseVisiblePolicy })}
                          className="w-full rounded-md border bg-background px-2 py-1 text-xs"
                        >
                          <option value="always_hidden">{isEN ? "Hide always" : "始终隐藏"}</option>
                          <option value="wait_only">{isEN ? "Show on wait_event only" : "仅 wait_event 显示"}</option>
                          <option value="always_show">{isEN ? "Show always" : "始终显示"}</option>
                          <option value="custom">{isEN ? "Custom per node" : "每节点自定义"}</option>
                        </select>
                        {flowConfigForm.closeVisiblePolicy === "custom" && (
                          <div className="grid grid-cols-2 gap-1">
                            {closeVisibleNodeIds.map((nodeId) => (
                              <label key={nodeId} className="flex items-center gap-1 text-xs">
                                <input
                                  type="checkbox"
                                  checked={!!flowConfigForm.customCloseVisible[nodeId]}
                                  onChange={(e) => {
                                    updateFlowConfigForm({
                                      customCloseVisible: {
                                        ...flowConfigForm.customCloseVisible,
                                        [nodeId]: e.target.checked,
                                      },
                                    });
                                  }}
                                />
                                <span className="truncate">{nodeId}</span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {flowConfigWizardStep === 2 && (
                    <div className="rounded-md border p-2 space-y-2">
                      <div className="text-[11px] text-muted-foreground">{isEN ? "Animation mapping" : "动画映射选择"}</div>
                      {(flowConfigForm.templateId === "scenario6_front_rear") && (
                        <>
                          <select value={flowConfigForm.frontAnimation} onChange={(e) => updateFlowConfigForm({ frontAnimation: e.target.value })} className="w-full rounded-md border px-2 py-1 text-xs">
                            <option value="">{isEN ? "Select frontAnimation (optional)" : "选择前置动画 frontAnimation（可空）"}</option>
                            {uploadedJsonFileNames.map((name) => <option key={`front-${name}`} value={name}>{name}</option>)}
                          </select>
                          <select value={flowConfigForm.rearAnimation} onChange={(e) => updateFlowConfigForm({ rearAnimation: e.target.value })} className="w-full rounded-md border px-2 py-1 text-xs">
                            <option value="">{isEN ? "Select rearAnimation (optional)" : "选择后置动画 rearAnimation（可空）"}</option>
                            {uploadedJsonFileNames.map((name) => <option key={`rear-${name}`} value={name}>{name}</option>)}
                          </select>
                        </>
                      )}
                      {(flowConfigForm.templateId === "scenario1" || flowConfigForm.templateId === "scenario3" || flowConfigForm.templateId === "scenario6_front_rear" || flowConfigForm.templateId === "scenario7_runtime_link" || flowConfigForm.templateId === "custom") && (
                        <select value={flowConfigForm.nonTap} onChange={(e) => updateFlowConfigForm({ nonTap: e.target.value })} className="w-full rounded-md border px-2 py-1 text-xs">
                          <option value="">{isEN ? "Select nonTap (optional)" : "选择 nonTap（可空）"}</option>
                          {uploadedJsonFileNames.map((name) => <option key={`nonTap-${name}`} value={name}>{name}</option>)}
                        </select>
                      )}
                      {(flowConfigForm.templateId !== "scenario1") && (
                        <select value={flowConfigForm.tapLoop} onChange={(e) => updateFlowConfigForm({ tapLoop: e.target.value })} className="w-full rounded-md border px-2 py-1 text-xs">
                          <option value="">{isEN ? "Select tapLoop" : "选择 tapLoop"}</option>
                          {uploadedJsonFileNames.map((name) => <option key={`tapLoop-${name}`} value={name}>{name}</option>)}
                        </select>
                      )}
                      {(flowConfigForm.templateId === "scenario4" || flowConfigForm.templateId === "scenario5") && (
                        <>
                          <select value={flowConfigForm.nonTap1} onChange={(e) => updateFlowConfigForm({ nonTap1: e.target.value })} className="w-full rounded-md border px-2 py-1 text-xs">
                            <option value="">{isEN ? "Select nonTap1 (optional)" : "选择 nonTap1（可空）"}</option>
                            {uploadedJsonFileNames.map((name) => <option key={`nonTap1-${name}`} value={name}>{name}</option>)}
                          </select>
                          <select value={flowConfigForm.tapLoop1} onChange={(e) => updateFlowConfigForm({ tapLoop1: e.target.value })} className="w-full rounded-md border px-2 py-1 text-xs">
                            <option value="">{isEN ? "Select tapLoop1" : "选择 tapLoop1"}</option>
                            {uploadedJsonFileNames.map((name) => <option key={`tapLoop1-${name}`} value={name}>{name}</option>)}
                          </select>
                          <select value={flowConfigForm.nonTap2} onChange={(e) => updateFlowConfigForm({ nonTap2: e.target.value })} className="w-full rounded-md border px-2 py-1 text-xs">
                            <option value="">{isEN ? "Select nonTap2 (optional)" : "选择 nonTap2（可空）"}</option>
                            {uploadedJsonFileNames.map((name) => <option key={`nonTap2-${name}`} value={name}>{name}</option>)}
                          </select>
                          <select value={flowConfigForm.tapLoop2} onChange={(e) => updateFlowConfigForm({ tapLoop2: e.target.value })} className="w-full rounded-md border px-2 py-1 text-xs">
                            <option value="">{isEN ? "Select tapLoop2" : "选择 tapLoop2"}</option>
                            {uploadedJsonFileNames.map((name) => <option key={`tapLoop2-${name}`} value={name}>{name}</option>)}
                          </select>
                        </>
                      )}
                      <div className="grid grid-cols-2 gap-2 pt-1 border-t">
                        <div>
                          <label className="mb-1 block text-[10px] text-muted-foreground">{isEN ? "Design Width" : "设计宽度"}</label>
                          <input type="number" value={flowConfigForm.designWidth} onChange={(e) => updateFlowConfigForm({ designWidth: Number(e.target.value) })} className="w-full rounded-md border px-2 py-1 text-xs" />
                        </div>
                        <div>
                          <label className="mb-1 block text-[10px] text-muted-foreground">{isEN ? "Design Height" : "设计高度"}</label>
                          <input type="number" value={flowConfigForm.designHeight} onChange={(e) => updateFlowConfigForm({ designHeight: Number(e.target.value) })} className="w-full rounded-md border px-2 py-1 text-xs" />
                        </div>
                      </div>
                      <select value={flowConfigForm.missingAnimationFallback} onChange={(e) => updateFlowConfigForm({ missingAnimationFallback: e.target.value as MissingAnimationFallback })} className="w-full rounded-md border px-2 py-1 text-xs">
                        <option value="next_segment">{isEN ? "Missing anim → next segment" : "动画缺失 → 下一段"}</option>
                        <option value="dismiss">{isEN ? "Missing anim → dismiss" : "动画缺失 → 关闭"}</option>
                      </select>
                    </div>
                  )}

                  {flowConfigWizardStep === 3 && (
                    <div className="rounded-md border p-2 space-y-2">
                      <div className="grid grid-cols-3 gap-2">
                        <select value={flowConfigForm.actionType} onChange={(e) => updateFlowConfigForm({ actionType: e.target.value as ActionType })} className="rounded-md border px-2 py-1 text-xs">
                          <option value="primary">{isEN ? "action: primary" : "动作: primary"}</option>
                          <option value="linkIndex">{isEN ? "action: linkIndex" : "动作: linkIndex"}</option>
                        </select>
                        <input type="number" value={flowConfigForm.actionLinkIndex} onChange={(e) => updateFlowConfigForm({ actionLinkIndex: Number(e.target.value) })} placeholder="action.linkIndex" className="rounded-md border px-2 py-1 text-xs" />
                        <select value={flowConfigForm.afterPrimaryAction} onChange={(e) => updateFlowConfigForm({ afterPrimaryAction: e.target.value as AfterPrimaryAction })} className="rounded-md border px-2 py-1 text-xs">
                          <option value="dismiss">{isEN ? "after: dismiss" : "后续: dismiss"}</option>
                          <option value="hold">{isEN ? "after: hold(ui)" : "后续: hold(ui)"}</option>
                        </select>
                      </div>
                      {(flowConfigForm.templateId === "scenario7_runtime_link") && (
                        <div className="grid grid-cols-2 gap-2">
                          <select value={flowConfigForm.actionSource} onChange={(e) => updateFlowConfigForm({ actionSource: e.target.value as ActionSource })} className="rounded-md border px-2 py-1 text-xs">
                            <option value="promo_response">{isEN ? "source: promo_response" : "source: promo_response"}</option>
                            <option value="custom_runtime">{isEN ? "source: custom runtime" : "source: 自定义 runtime"}</option>
                          </select>
                          {flowConfigForm.actionSource === "custom_runtime" && (
                            <input type="text" value={flowConfigForm.customRuntimeSource} onChange={(e) => updateFlowConfigForm({ customRuntimeSource: e.target.value })} placeholder={isEN ? "Custom source name" : "自定义 source 名"} className="rounded-md border px-2 py-1 text-xs" />
                          )}
                        </div>
                      )}
                      {flowConfigForm.templateId === "scenario5" && (
                        <div className="grid grid-cols-2 gap-2">
                          <select value={flowConfigForm.firstClickBehavior} onChange={(e) => updateFlowConfigForm({ firstClickBehavior: e.target.value as FirstClickBehavior })} className="rounded-md border px-2 py-1 text-xs">
                            <option value="route_primary">{isEN ? "route_primary" : "跳转 primary"}</option>
                            <option value="route_linkIndex">{isEN ? "route_linkIndex" : "跳转 linkIndex"}</option>
                            <option value="goto_next_segment">{isEN ? "goto_next_segment" : "进入下一段"}</option>
                            <option value="dismiss">{isEN ? "dismiss" : "关闭"}</option>
                          </select>
                          <input type="number" value={flowConfigForm.firstClickLinkIndex} onChange={(e) => updateFlowConfigForm({ firstClickLinkIndex: Number(e.target.value) })} placeholder="linkIndex" className="rounded-md border px-2 py-1 text-xs" />
                        </div>
                      )}
                      <label className="flex items-center gap-1 text-xs">
                        <input type="checkbox" checked={flowConfigForm.useHitAreas} onChange={(e) => updateFlowConfigForm({ useHitAreas: e.target.checked })} />
                        <span>{isEN ? "Use hitAreas" : "使用热区按钮"}</span>
                      </label>
                      {flowConfigForm.useHitAreas && (
                        <div className="space-y-2">
                          {flowConfigForm.hitAreas.map((area) => (
                            <div key={area.id} className="grid grid-cols-6 gap-1">
                              <input value={area.eventName} onChange={(e) => updateHitAreaItem(area.id, { eventName: e.target.value })} placeholder="event" className="rounded-md border px-2 py-1 text-xs col-span-2" />
                              <input type="number" value={area.frame.x} onChange={(e) => updateHitAreaItem(area.id, { frame: { ...area.frame, x: Number(e.target.value) } })} placeholder="x" className="rounded-md border px-2 py-1 text-xs" />
                              <input type="number" value={area.frame.y} onChange={(e) => updateHitAreaItem(area.id, { frame: { ...area.frame, y: Number(e.target.value) } })} placeholder="y" className="rounded-md border px-2 py-1 text-xs" />
                              <input type="number" value={area.frame.w} onChange={(e) => updateHitAreaItem(area.id, { frame: { ...area.frame, w: Number(e.target.value) } })} placeholder="w" className="rounded-md border px-2 py-1 text-xs" />
                              <input type="number" value={area.frame.h} onChange={(e) => updateHitAreaItem(area.id, { frame: { ...area.frame, h: Number(e.target.value) } })} placeholder="h" className="rounded-md border px-2 py-1 text-xs" />
                              <select value={area.targetType} onChange={(e) => updateHitAreaItem(area.id, { targetType: e.target.value as HitAreaTargetType })} className="rounded-md border px-2 py-1 text-xs col-span-3">
                                <option value="route_primary">route_primary</option>
                                <option value="route_linkIndex">route_linkIndex</option>
                                <option value="goto_next_segment">goto_next_segment</option>
                                <option value="dismiss">dismiss</option>
                              </select>
                              <input type="number" value={area.targetLinkIndex} onChange={(e) => updateHitAreaItem(area.id, { targetLinkIndex: Number(e.target.value) })} placeholder="linkIndex" className="rounded-md border px-2 py-1 text-xs col-span-2" />
                              <button type="button" onClick={() => removeHitAreaItem(area.id)} className="rounded-md border px-2 py-1 text-xs col-span-1">{isEN ? "Del" : "删"}</button>
                            </div>
                          ))}
                          <button type="button" onClick={addHitAreaItem} className="inline-flex items-center rounded-md border px-2 py-1 text-xs hover:bg-accent">
                            {isEN ? "Add hit area" : "新增热区"}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {flowConfigWizardStep === 4 && (
                    <>
                      <div className="rounded-md border p-2 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="text-[11px] text-muted-foreground">{isEN ? "JSON preview / advanced" : "JSON 预览 / 高级编辑"}</div>
                          <button
                            type="button"
                            onClick={() => copyText(flowConfigPreviewText)}
                            className="inline-flex items-center rounded-md border px-2 py-1 text-[11px] hover:bg-accent"
                          >
                            {isEN ? "Copy JSON" : "复制 JSON"}
                          </button>
                        </div>
                        <textarea
                          value={flowConfigPreviewText}
                          readOnly={!flowConfigManualMode}
                          onChange={(e) => {
                            if (!flowConfigManualMode) return;
                            setFlowConfigManualText(e.target.value);
                            markFlowConfigDirty();
                            try {
                              JSON.parse(e.target.value);
                              setFlowConfigManualError(null);
                            } catch {
                              setFlowConfigManualError(isEN ? "JSON parse error" : "JSON 解析错误");
                            }
                          }}
                          className="h-40 w-full rounded-md border bg-background px-2 py-2 text-[11px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        />
                        {flowConfigManualError && <p className="text-xs text-red-600">{flowConfigManualError}</p>}
                        {flowConfigErrors.length > 0 && (
                          <div className="rounded-md border border-red-200 bg-red-50 p-2">
                            {flowConfigErrors.map((error, index) => (
                              <p key={`${error}-${index}`} className="text-xs text-red-600">{error}</p>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={handleSaveFlowConfig}
                        className="inline-flex items-center rounded-md border px-2 py-1 text-xs hover:bg-accent"
                      >
                        {isEN ? "Validate & Save flowConfig" : "校验并保存 flowConfig"}
                      </button>
                    </>
                  )}
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      disabled={flowConfigWizardStep === 1}
                      onClick={() => setFlowConfigWizardStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4) : prev))}
                      className="inline-flex items-center rounded-md border px-2 py-1 text-xs hover:bg-accent disabled:opacity-50"
                    >
                      {isEN ? "Prev" : "上一步"}
                    </button>
                    <button
                      type="button"
                      disabled={flowConfigWizardStep === 4}
                      onClick={() => setFlowConfigWizardStep((prev) => (prev < 4 ? ((prev + 1) as 1 | 2 | 3 | 4) : prev))}
                      className="inline-flex items-center rounded-md border px-2 py-1 text-xs hover:bg-accent disabled:opacity-50"
                    >
                      {isEN ? "Next" : "下一步"}
                    </button>
                  </div>
                </div>
              </div>
            )}
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setCompressWizardStep(2)} className="inline-flex items-center rounded-md border px-3 py-1.5 text-xs hover:bg-accent">
                {isEN ? "Back" : "上一步"}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!flowConfigConfigured) {
                    setCompressError(isEN ? "Please configure flowConfig first" : "请先配置 flowConfig");
                    return;
                  }
                  setCompressError(null);
                  setCompressWizardStep(4);
                }}
                className="inline-flex items-center rounded-md border px-3 py-1.5 text-xs hover:bg-accent"
              >
                {isEN ? "Next: Compress" : "下一步：压缩"}
              </button>
            </div>
          </div>
        )}

        {compressWizardStep === 4 && (
          <div className="space-y-3 rounded-md border bg-background p-3">
            <div className="rounded-md border bg-accent/30 p-2 text-xs">
              <div>{isEN ? "ZIP name" : "压缩包名"}: {zipFilename.trim() || (isEN ? "Auto" : "自动生成")}</div>
              <div>{isEN ? "Files" : "文件"}: {compressFiles.length}</div>
              <div>{isEN ? "flowConfig" : "flowConfig"}: {flowConfigConfigured ? (isEN ? "Configured" : "已配置") : (isEN ? "Not configured" : "未配置")}</div>
            </div>
            {compressFiles.length > 0 && (
              <div className="rounded-md border bg-background p-3">
                <div className="mb-2 text-xs font-medium">
                  {isEN ? "Selected files" : "已选文件"} ({compressFiles.length})
                </div>
                <div className="max-h-32 overflow-y-auto space-y-1">
                  {compressFiles.map((file, index) => (
                    <div key={index} className="flex items-center justify-between text-xs">
                      <span className="truncate" title={file.name}>
                        {file.name}
                      </span>
                      <span className="text-muted-foreground">
                        {(file.size / 1024).toFixed(1)} KB
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setCompressWizardStep(3)} className="inline-flex items-center rounded-md border px-3 py-1.5 text-xs hover:bg-accent">
                {isEN ? "Back" : "上一步"}
              </button>
              <button
                type="submit"
                disabled={compressFiles.length === 0 || compressStatus === 'uploading' || !flowConfigConfigured}
                className="inline-flex items-center rounded-md border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-50"
              >
                {compressStatus === 'uploading'
                  ? (isEN ? 'Compressing...' : '压缩中...')
                  : (isEN ? 'Compress Files' : '压缩文件')
                }
              </button>

              {compressStatus === 'ready' && (
                <button
                  type="button"
                  onClick={handleCompressDownload}
                  className="inline-flex items-center rounded-md border bg-blue-600 px-3 py-1.5 text-xs text-white hover:bg-blue-700"
                >
                  {isEN ? 'Download ZIP' : '下载ZIP文件'}
                </button>
              )}

              {compressFiles.length > 0 && (
                <button
                  type="button"
                  onClick={handleCompressReset}
                  className="ml-auto inline-flex items-center rounded-md border px-2 py-1 text-xs hover:bg-accent"
                >
                  {isEN ? 'Clear' : '清空'}
                </button>
              )}
            </div>
          </div>
        )}

        {compressError && (
          <div className="rounded-md border border-red-200 bg-red-50 p-2">
            <p className="text-xs text-red-600">{compressError}</p>
          </div>
        )}

        {compressStatus === 'ready' && compressResult && compressExpiryTime && (
          <div className="rounded-md border border-green-200 bg-green-50 p-3">
            <div className="text-xs font-medium text-green-800 mb-2">
              {isEN ? "Compression successful!" : "压缩成功！"}
            </div>
            <div className="text-xs text-green-700 space-y-1">
              <div>{isEN ? "Files" : "文件数"}: {compressResult.fileCount}</div>
              <div>{isEN ? "Total size" : "总大小"}: {(compressResult.totalSize / 1024).toFixed(1)} KB</div>
              <div className="text-blue-600 font-medium">
                {isEN ? "Expires in: " : "剩余时间: "}
                {Math.max(0, Math.floor((compressExpiryTime - currentTime) / 1000))}s
              </div>
              <div className="text-xs text-gray-500">
                {isEN ? "File will be automatically deleted after expiration" : "文件将在过期后自动删除"}
              </div>
            </div>
          </div>
        )}
      </form>
    </FeaturePanel>
  );
}
