export type FlowTemplateId =
  | "scenario1"
  | "scenario2"
  | "scenario3"
  | "scenario4"
  | "scenario5"
  | "scenario6_front_rear"
  | "scenario7_runtime_link"
  | "custom";
export type CloseVisiblePolicy = "always_hidden" | "wait_only" | "always_show" | "custom";
export type ActionType = "primary" | "linkIndex";
export type ActionSource = "primary" | "promo_response" | "custom_runtime";
export type AfterPrimaryAction = "dismiss" | "hold";
export type FirstClickBehavior = "goto_next_segment" | "route_primary" | "route_linkIndex" | "dismiss";
export type HitAreaTargetType = "route_primary" | "route_linkIndex" | "goto_next_segment" | "dismiss";
export type MissingAnimationFallback = "next_segment" | "dismiss";

export type FlowFrame = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type FlowHitAreaForm = {
  id: string;
  eventName: string;
  frame: FlowFrame;
  targetType: HitAreaTargetType;
  targetLinkIndex: number;
};

export type FlowConfigFormModel = {
  templateId: FlowTemplateId;
  enableCloseButton: boolean;
  closeButtonFrame: FlowFrame;
  closeVisiblePolicy: CloseVisiblePolicy;
  customCloseVisible: Record<string, boolean>;
  actionType: ActionType;
  actionSource: ActionSource;
  actionLinkIndex: number;
  afterPrimaryAction: AfterPrimaryAction;
  firstClickBehavior: FirstClickBehavior;
  firstClickLinkIndex: number;
  useHitAreas: boolean;
  hitAreas: FlowHitAreaForm[];
  nonTap: string;
  tapLoop: string;
  nonTap1: string;
  tapLoop1: string;
  nonTap2: string;
  tapLoop2: string;
  frontAnimation: string;
  rearAnimation: string;
  designWidth: number;
  designHeight: number;
  missingAnimationFallback: MissingAnimationFallback;
  customRuntimeSource: string;
};

export type FlowConfigNode = {
  id: string;
  type: "animation" | "wait_event" | "action" | "ui" | "dismiss";
  slot?: "display" | "interactive";
  animation?: string;
  endPolicy?: "disappear" | "loop" | "pause";
  event?: string;
  closeVisible?: boolean;
  source?: string;
  linkIndex?: number;
  hitAreas?: Array<{ event: string; frame: FlowFrame }>;
  slotVisibility?: Record<string, boolean>;
  on?: Record<string, string>;
};

export type GeneratedFlowConfig = {
  version: number;
  entry: string;
  animations: Record<string, string>;
  nodes: FlowConfigNode[];
  transitions: Array<Record<string, unknown>>;
  designWidth?: number;
  designHeight?: number;
  closeButton?: { frame: FlowFrame };
};

export function createDefaultFlowConfigForm(): FlowConfigFormModel {
  return {
    templateId: "scenario3",
    enableCloseButton: false,
    closeButtonFrame: { x: 331, y: 80, w: 28, h: 28 },
    closeVisiblePolicy: "wait_only",
    customCloseVisible: {},
    actionType: "primary",
    actionSource: "primary",
    actionLinkIndex: 0,
    afterPrimaryAction: "dismiss",
    firstClickBehavior: "goto_next_segment",
    firstClickLinkIndex: 0,
    useHitAreas: false,
    hitAreas: [],
    nonTap: "",
    tapLoop: "",
    nonTap1: "",
    tapLoop1: "",
    nonTap2: "",
    tapLoop2: "",
    frontAnimation: "",
    rearAnimation: "",
    designWidth: 375,
    designHeight: 812,
    missingAnimationFallback: "next_segment",
    customRuntimeSource: "",
  };
}

export function toSafeNumber(value: number, fallback: number) {
  return Number.isFinite(value) ? value : fallback;
}

export function resolveCloseVisible(
  form: FlowConfigFormModel,
  nodeId: string,
  nodeType: FlowConfigNode["type"]
) {
  if (form.closeVisiblePolicy === "always_hidden") return false;
  if (form.closeVisiblePolicy === "always_show") return true;
  if (form.closeVisiblePolicy === "wait_only") return nodeType === "wait_event" || nodeType === "ui";
  return !!form.customCloseVisible[nodeId];
}

export function buildActionNode(
  id: string,
  source: string,
  actionType: ActionType,
  actionLinkIndex: number,
  completedTarget: string,
  actionFailedTarget: string,
  closeVisible: boolean
): FlowConfigNode {
  return {
    id,
    type: "action",
    source: source || "primary",
    ...(actionType === "linkIndex" ? { linkIndex: actionLinkIndex } : {}),
    closeVisible,
    on: {
      completed: completedTarget,
      action_failed: actionFailedTarget,
    },
  };
}

export function addAnimation(
  animations: Record<string, string>,
  key: string,
  filename: string
) {
  if (!filename) return;
  animations[key] = filename;
}

export function createHitArea() {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    eventName: "tap_btn_1",
    frame: { x: 0, y: 0, w: 100, h: 40 },
    targetType: "route_primary" as HitAreaTargetType,
    targetLinkIndex: 0,
  };
}

export function validateFlowConfigObject(
  config: unknown,
  uploadedFileNames: string[]
): string[] {
  const errors: string[] = [];
  if (!config || typeof config !== "object") {
    return ["flowConfig 不是合法对象"];
  }
  const typed = config as Partial<GeneratedFlowConfig>;
  if (typeof typed.version !== "number") errors.push("version 必须是 number");
  if (typeof typed.entry !== "string" || !typed.entry) errors.push("entry 必须是非空字符串");
  if (!typed.animations || typeof typed.animations !== "object") errors.push("animations 必须是对象");
  if (!Array.isArray(typed.nodes)) errors.push("nodes 必须是数组");
  if (!Array.isArray(typed.transitions)) errors.push("transitions 必须是数组");
  if (errors.length > 0) return errors;

  const nodes = typed.nodes as FlowConfigNode[];
  const nodeIds = new Set(nodes.map((node) => node.id));
  if (!nodeIds.has(typed.entry as string)) {
    errors.push(`entry 指向的节点不存在: ${typed.entry}`);
  }

  const animations = typed.animations as Record<string, string>;
  const uploadedSet = new Set(uploadedFileNames);
  const hitAreaEvents = new Set<string>();
  for (const node of nodes) {
    if (node.type === "animation") {
      const key = node.animation;
      if (!key || !animations[key]) {
        errors.push(`动画节点 ${node.id} 引用的 animations key 不存在: ${String(key)}`);
      } else if (!uploadedSet.has(animations[key])) {
        errors.push(`animations.${key} 对应文件不存在于上传列表: ${animations[key]}`);
      }
    }
    if (node.hitAreas) {
      for (const area of node.hitAreas) {
        const frame = area.frame;
        if (
          !Number.isFinite(frame.x) ||
          !Number.isFinite(frame.y) ||
          !Number.isFinite(frame.w) ||
          !Number.isFinite(frame.h) ||
          frame.w <= 0 ||
          frame.h <= 0
        ) {
          errors.push(`节点 ${node.id} 的热区 ${area.event} 坐标不合法`);
        }
        if (hitAreaEvents.has(area.event)) {
          errors.push(`热区事件名重复: ${area.event}`);
        } else {
          hitAreaEvents.add(area.event);
        }
      }
    }
  }
  return errors;
}

export function generateFlowConfigFromForm(form: FlowConfigFormModel): GeneratedFlowConfig {
  const animations: Record<string, string> = {};
  const nodes: FlowConfigNode[] = [];
  const holdNodeId = "hold_for_next";
  const dismissNodeId = "dismiss";

  const pushDismiss = () => {
    if (!nodes.find((node) => node.id === dismissNodeId)) {
      nodes.push({ id: dismissNodeId, type: "dismiss" });
    }
  };

  const ensureHoldNode = () => {
    if (!nodes.find((node) => node.id === holdNodeId)) {
      nodes.push({
        id: holdNodeId,
        type: "ui",
        closeVisible: resolveCloseVisible(form, holdNodeId, "ui"),
      });
    }
  };

  const primaryCompletedTarget = form.afterPrimaryAction === "hold" ? holdNodeId : dismissNodeId;
  const actionFailedDefault = dismissNodeId;
  const missingAnimTarget = form.missingAnimationFallback === "dismiss" ? dismissNodeId : ""; // "" means fill per-segment

  const buildWaitNode = (
    id: string,
    fallbackTarget: string,
    gotoNextSegmentId: string | null
  ) => {
    const closeVisible = resolveCloseVisible(form, id, "wait_event");
    const on: Record<string, string> = {};
    const hitAreas: Array<{ event: string; frame: FlowFrame }> = [];
    const extraNodes: FlowConfigNode[] = [];

    const resolveTarget = (targetType: HitAreaTargetType, linkIndex: number, idx: number) => {
      if (targetType === "dismiss") return dismissNodeId;
      if (targetType === "goto_next_segment") return gotoNextSegmentId || fallbackTarget;
      const actionNodeId = `${id}_action_${idx + 1}`;
      extraNodes.push(
        buildActionNode(
          actionNodeId,
          "primary",
          targetType === "route_linkIndex" ? "linkIndex" : "primary",
          linkIndex,
          primaryCompletedTarget,
          actionFailedDefault,
          resolveCloseVisible(form, actionNodeId, "action")
        )
      );
      return actionNodeId;
    };

    if (form.useHitAreas && form.hitAreas.length > 0) {
      form.hitAreas.forEach((area, idx) => {
        on[area.eventName] = resolveTarget(area.targetType, area.targetLinkIndex, idx);
        hitAreas.push({
          event: area.eventName,
          frame: {
            x: toSafeNumber(area.frame.x, 0),
            y: toSafeNumber(area.frame.y, 0),
            w: toSafeNumber(area.frame.w, 0),
            h: toSafeNumber(area.frame.h, 0),
          },
        });
      });
      return {
        node: {
          id,
          type: "wait_event",
          slot: "interactive",
          closeVisible,
          hitAreas,
          on,
        } as FlowConfigNode,
        extraNodes,
      };
    }

    on.tap_interactive = fallbackTarget;
    return {
      node: {
        id,
        type: "wait_event",
        event: "tap_interactive",
        closeVisible,
        on,
      } as FlowConfigNode,
      extraNodes,
    };
  };

  // add a single animation node
  function addSegmentAnimation(
    id: string,
    animationKey: string,
    slot: "display" | "interactive",
    endPolicy: "disappear" | "loop" | "pause",
    completedTarget: string,
    missingAnimTarget: string,
    closeVisible: boolean
  ) {
    nodes.push({
      id,
      type: "animation",
      animation: animationKey,
      slot,
      endPolicy,
      closeVisible,
      on: {
        completed: completedTarget,
        missing_animation: missingAnimTarget,
      },
    });
  }

  // entry helper: returns the first node ID a segment should start at
  const segmentEntry = (nonTapFile: string, nonTapId: string, tapLoopId: string) =>
    nonTapFile ? nonTapId : tapLoopId;

  // animation segment helper: adds nonTap (optional) + tapLoop pair for one segment
  const pushSegmentPair = (
    nonTapId: string,
    tapLoopId: string,
    nonTapAnimKey: string,
    tapLoopAnimKey: string,
    nonTapFile: string,
    tapLoopTarget: string
  ) => {
    const missingTarget = missingAnimTarget || tapLoopId;
    if (nonTapFile) {
      addSegmentAnimation(
        nonTapId, nonTapAnimKey, "display", "disappear",
        tapLoopId, missingTarget,
        resolveCloseVisible(form, nonTapId, "animation")
      );
    }
    addSegmentAnimation(
      tapLoopId, tapLoopAnimKey, "interactive", "loop",
      tapLoopTarget, dismissNodeId,
      resolveCloseVisible(form, tapLoopId, "animation")
    );
  };

  // build main action node helper
  const pushMainAction = (
    actionId: string,
    sourceOverride?: string
  ) => {
    const source = sourceOverride ?? (form.actionSource === "custom_runtime" && form.customRuntimeSource ? form.customRuntimeSource : form.actionSource);
    nodes.push(
      buildActionNode(
        actionId,
        source,
        form.actionType,
        form.actionLinkIndex,
        primaryCompletedTarget,
        actionFailedDefault,
        resolveCloseVisible(form, actionId, "action")
      )
    );
  };

  // =========================================================
  // TEMPLATE: scenario1 — type 4 (nonTap only, no click)
  // =========================================================
  if (form.templateId === "scenario1") {
    addAnimation(animations, "nonTap", form.nonTap);
    const segTarget = form.afterPrimaryAction === "hold" ? holdNodeId : dismissNodeId;
    const missTarget = missingAnimTarget || segTarget;
    addSegmentAnimation(
      "segment_non_tap", "nonTap", "display", "disappear",
      segTarget, missTarget,
      resolveCloseVisible(form, "segment_non_tap", "animation")
    );
  }

  // =========================================================
  // TEMPLATE: scenario2 — type 3 (tapLoop only)
  // =========================================================
  if (form.templateId === "scenario2") {
    addAnimation(animations, "tapLoop", form.tapLoop);
    addSegmentAnimation(
      "segment_tap_loop", "tapLoop", "interactive", "loop",
      "wait_tap", dismissNodeId,
      resolveCloseVisible(form, "segment_tap_loop", "animation")
    );
    pushMainAction("action_primary");
    const waitBuilt = buildWaitNode("wait_tap", "action_primary", null);
    nodes.push(waitBuilt.node, ...waitBuilt.extraNodes);
  }

  // =========================================================
  // TEMPLATE: scenario3 — type 1/2 (nonTap → tapLoop)
  // =========================================================
  if (form.templateId === "scenario3") {
    addAnimation(animations, "nonTap", form.nonTap);
    addAnimation(animations, "tapLoop", form.tapLoop);
    pushSegmentPair(
      "segment_non_tap", "segment_tap_loop",
      "nonTap", "tapLoop",
      form.nonTap, "wait_tap"
    );
    pushMainAction("action_primary");
    const waitBuilt = buildWaitNode("wait_tap", "action_primary", null);
    nodes.push(waitBuilt.node, ...waitBuilt.extraNodes);
  }

  // =========================================================
  // TEMPLATE: scenario4 — type 5 (two segments, A click→B)
  // =========================================================
  if (form.templateId === "scenario4") {
    addAnimation(animations, "nonTap1", form.nonTap1);
    addAnimation(animations, "tapLoop1", form.tapLoop1);
    addAnimation(animations, "nonTap2", form.nonTap2);
    addAnimation(animations, "tapLoop2", form.tapLoop2);

    const seg2FirstId = form.nonTap2 ? "segment2_non_tap" : "segment2_tap_loop";

    pushSegmentPair(
      "segment1_non_tap", "segment1_tap_loop",
      "nonTap1", "tapLoop1",
      form.nonTap1, "wait1_tap"
    );

    // A段点击→进入B段（goto_next_segment），不执行跳转
    const wait1Built = buildWaitNode("wait1_tap", seg2FirstId, seg2FirstId);
    nodes.push(wait1Built.node, ...wait1Built.extraNodes);

    pushSegmentPair(
      "segment2_non_tap", "segment2_tap_loop",
      "nonTap2", "tapLoop2",
      form.nonTap2, "wait2_tap"
    );
    pushMainAction("action_primary");
    const wait2Built = buildWaitNode("wait2_tap", "action_primary", null);
    nodes.push(wait2Built.node, ...wait2Built.extraNodes);
  }

  // =========================================================
  // TEMPLATE: scenario5 — type 6 (A full then B full)
  // =========================================================
  if (form.templateId === "scenario5") {
    addAnimation(animations, "nonTap1", form.nonTap1);
    addAnimation(animations, "tapLoop1", form.tapLoop1);
    addAnimation(animations, "nonTap2", form.nonTap2);
    addAnimation(animations, "tapLoop2", form.tapLoop2);

    const seg2FirstId = form.nonTap2 ? "segment2_non_tap" : "segment2_tap_loop";

    pushSegmentPair(
      "segment1_non_tap", "segment1_tap_loop",
      "nonTap1", "tapLoop1",
      form.nonTap1, "wait1_tap"
    );

    // A段点击行为可配置：跳转链接 / 进B段 / 关闭
    let firstClickTarget: string;
    const firstClickBehaviorId = "goto_next_action";
    if (form.firstClickBehavior === "dismiss") {
      firstClickTarget = dismissNodeId;
    } else if (form.firstClickBehavior === "route_primary" || form.firstClickBehavior === "route_linkIndex") {
      nodes.push(
        buildActionNode(
          firstClickBehaviorId,
          "primary",
          form.firstClickBehavior === "route_linkIndex" ? "linkIndex" : "primary",
          form.firstClickLinkIndex,
          seg2FirstId,
          actionFailedDefault,
          resolveCloseVisible(form, firstClickBehaviorId, "action")
        )
      );
      firstClickTarget = firstClickBehaviorId;
    } else {
      firstClickTarget = seg2FirstId;
    }

    const wait1Built = buildWaitNode("wait1_tap", firstClickTarget, seg2FirstId);
    nodes.push(wait1Built.node, ...wait1Built.extraNodes);

    pushSegmentPair(
      "segment2_non_tap", "segment2_tap_loop",
      "nonTap2", "tapLoop2",
      form.nonTap2, "wait2_tap"
    );
    pushMainAction("action2_primary");
    const wait2Built = buildWaitNode("wait2_tap", "action2_primary", null);
    nodes.push(wait2Built.node, ...wait2Built.extraNodes);
  }

  // =========================================================
  // TEMPLATE: scenario6 — type 7 (front/rear transition animation)
  // =========================================================
  if (form.templateId === "scenario6_front_rear") {
    addAnimation(animations, "frontAnimation", form.frontAnimation);
    addAnimation(animations, "nonTap", form.nonTap);
    addAnimation(animations, "tapLoop", form.tapLoop);
    addAnimation(animations, "rearAnimation", form.rearAnimation);

    const missFront = missingAnimTarget || (form.nonTap ? "segment_non_tap" : "segment_tap_loop");
    addSegmentAnimation(
      "segment_front", "frontAnimation", "display", "disappear",
      form.nonTap ? "segment_non_tap" : "segment_tap_loop",
      missFront,
      resolveCloseVisible(form, "segment_front", "animation")
    );

    pushSegmentPair(
      "segment_non_tap", "segment_tap_loop",
      "nonTap", "tapLoop",
      form.nonTap, "wait_tap"
    );

    const hideInteractId = "hide_interactive_layer";
    nodes.push({
      id: hideInteractId,
      type: "ui",
      slotVisibility: { interactive: false },
      closeVisible: resolveCloseVisible(form, hideInteractId, "ui"),
      on: { completed: "segment_rear" },
    });

    pushMainAction("action_primary");
    const waitBuilt = buildWaitNode("wait_tap", "action_primary", null);
    nodes.push(waitBuilt.node, ...waitBuilt.extraNodes);

    // Override primary action's completed target to go to hide → rear
    const primaryAction = nodes.find((n) => n.id === "action_primary");
    if (primaryAction?.on) {
      primaryAction.on.completed = hideInteractId;
    }

    const missRear = missingAnimTarget || dismissNodeId;
    addSegmentAnimation(
      "segment_rear", "rearAnimation", "display", "disappear",
      dismissNodeId, missRear,
      resolveCloseVisible(form, "segment_rear", "animation")
    );
  }

  // =========================================================
  // TEMPLATE: scenario7 — type 8 (runtime dynamic link)
  // =========================================================
  if (form.templateId === "scenario7_runtime_link") {
    addAnimation(animations, "nonTap", form.nonTap);
    addAnimation(animations, "tapLoop", form.tapLoop);

    const runtimeSource = form.actionSource === "custom_runtime" && form.customRuntimeSource
      ? form.customRuntimeSource
      : form.actionSource;
    const isPromo = runtimeSource === "promo_response";
    const runtimeEvent = isPromo ? "promo_received" : "runtime_received";
    const runtimeFailedEvent = isPromo ? "promo_failed" : "runtime_failed";

    pushSegmentPair(
      "segment_non_tap", "segment_tap_loop",
      "nonTap", "tapLoop",
      form.nonTap, "wait_tap"
    );

    const triggerActionId = "trigger_runtime_request";
    const runtimeActionId = "action_with_runtime_link";

    // action that triggers the runtime request (e.g. promo route)
    nodes.push(
      buildActionNode(
        triggerActionId,
        "primary",
        "primary",
        0,
        "wait_tap",    // 回到wait继续等待
        "wait_tap",
        resolveCloseVisible(form, triggerActionId, "action")
      )
    );

    // action that reads runtime link from cache
    nodes.push(
      buildActionNode(
        runtimeActionId,
        runtimeSource,
        form.actionType,
        form.actionLinkIndex,
        primaryCompletedTarget,
        actionFailedDefault,
        resolveCloseVisible(form, runtimeActionId, "action")
      )
    );

    // wait_event listens for both tap and runtime events
    const waitCloseVisible = resolveCloseVisible(form, "wait_tap", "wait_event");
    const waitOn: Record<string, string> = {
      tap_interactive: triggerActionId,
      [runtimeEvent]: runtimeActionId,
    };
    if (runtimeFailedEvent) {
      waitOn[runtimeFailedEvent] = dismissNodeId;
    }

    if (form.useHitAreas && form.hitAreas.length > 0) {
      const hitAreas: Array<{ event: string; frame: FlowFrame }> = [];
      form.hitAreas.forEach((area) => {
        waitOn[area.eventName] = triggerActionId;
        hitAreas.push({
          event: area.eventName,
          frame: {
            x: toSafeNumber(area.frame.x, 0),
            y: toSafeNumber(area.frame.y, 0),
            w: toSafeNumber(area.frame.w, 0),
            h: toSafeNumber(area.frame.h, 0),
          },
        });
      });
      nodes.push({
        id: "wait_tap",
        type: "wait_event",
        slot: "interactive",
        closeVisible: waitCloseVisible,
        hitAreas,
        on: waitOn,
      });
    } else {
      nodes.push({
        id: "wait_tap",
        type: "wait_event",
        event: "tap_interactive",
        closeVisible: waitCloseVisible,
        on: waitOn,
      });
    }
  }

  // =========================================================
  // TEMPLATE: custom — basic tapLoop → wait → action
  // =========================================================
  if (form.templateId === "custom") {
    addAnimation(animations, "tapLoop", form.tapLoop);
    addSegmentAnimation(
      "segment_tap_loop", "tapLoop", "interactive", "loop",
      "wait_tap", dismissNodeId,
      resolveCloseVisible(form, "segment_tap_loop", "animation")
    );
    pushMainAction("action_primary");
    const waitBuilt = buildWaitNode("wait_tap", "action_primary", null);
    nodes.push(waitBuilt.node, ...waitBuilt.extraNodes);
  }

  if (form.afterPrimaryAction === "hold") {
    ensureHoldNode();
  }
  pushDismiss();

  const entryLookup: Record<FlowTemplateId, string> = {
    scenario1: "segment_non_tap",
    scenario2: "segment_tap_loop",
    scenario3: segmentEntry(form.nonTap, "segment_non_tap", "segment_tap_loop"),
    scenario4: segmentEntry(form.nonTap1, "segment1_non_tap", "segment1_tap_loop"),
    scenario5: segmentEntry(form.nonTap1, "segment1_non_tap", "segment1_tap_loop"),
    scenario6_front_rear: form.frontAnimation ? "segment_front" : segmentEntry(form.nonTap, "segment_non_tap", "segment_tap_loop"),
    scenario7_runtime_link: segmentEntry(form.nonTap, "segment_non_tap", "segment_tap_loop"),
    custom: "segment_tap_loop",
  };

  const config: GeneratedFlowConfig = {
    version: 1,
    entry: entryLookup[form.templateId] ?? "segment_tap_loop",
    animations,
    nodes,
    transitions: [],
    ...(form.designWidth && form.designHeight
      ? { designWidth: form.designWidth, designHeight: form.designHeight }
      : {}),
    ...(form.enableCloseButton
      ? {
          closeButton: {
            frame: {
              x: form.closeButtonFrame.x,
              y: form.closeButtonFrame.y,
              w: form.closeButtonFrame.w,
              h: form.closeButtonFrame.h,
            },
          },
        }
      : {}),
  };

  return config;
}
