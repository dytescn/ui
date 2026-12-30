// rout/task_view.ts
// 对话任务「处理过程」卡片与最终助手消息使用同一套布局 / 流程样式：
// - 运行中把 task.steps 转成与 chat_detail.flow 相同结构的 ChatFlow，交给 renderFlow 渲染；
// - 卡片外层结构与 tpl_chat_assistant_msg 一致（头像行 + 处理流程 + 气泡 + 操作栏）；
// - 任务结束时原地替换为最终助手消息（replaceTaskCardWithFinal），不再整页重载消息列表；
// - 更新时去重（步骤签名不变不重绘）并保持 details 展开状态与滚动位置，避免页面跳动。
import { escapeHtml, renderFlow } from "../utils/display.ts";
import { renderMessage, type Message } from "./render_msg.ts";
import type { ChatFlow, ChatFlowCall, ChatFlowStage } from "../apis/flow.ts";
import type { ChatTask, TaskStep } from "../apis/tasks.ts";

const STAGE_ORDER = ["think", "plugins", "reply"] as const;

const STAGE_TEXT: Record<string, string> = {
  queued: "准备开始",
  think: "正在理解需求…",
  plugins: "正在调用插件…",
  reply: "正在生成回复…",
  done: "完成",
  error: "失败",
};

const stageText = (stage?: string): string => {
  const key = String(stage ?? "");
  return STAGE_TEXT[key] ?? (key || "正在处理…");
};

const stageStatus = (steps: TaskStep[]): string => {
  const last = steps[steps.length - 1];
  if (!last) return "running";
  if (last.status === "running") return "running";
  if (last.status === "error") return "error";
  if (steps.every((step) => step.status === "skipped")) return "skipped";
  return "ok";
};

const stepTime = (step: TaskStep): number | undefined =>
  typeof step.time === "number" && Number.isFinite(step.time) ? step.time : undefined;

const asDetail = (step: TaskStep): Record<string, unknown> => {
  const detail = step.detail;
  return detail && typeof detail === "object" && !Array.isArray(detail)
    ? detail as Record<string, unknown>
    : {};
};

const pluginCallsFromSteps = (steps: TaskStep[]): ChatFlowCall[] => {
  const calls: ChatFlowCall[] = [];
  for (const step of steps) {
    const detail = asDetail(step);
    if (Array.isArray(detail.calls)) {
      for (const raw of detail.calls as Record<string, unknown>[]) {
        const duration = Number(raw.duration_ms);
        calls.push({
          step: Number(raw.step ?? calls.length + 1),
          plugin: raw.plugin ? String(raw.plugin) : undefined,
          prompt: raw.prompt ? String(raw.prompt) : undefined,
          params: { keyword: raw.prompt ? String(raw.prompt) : "" },
          status: raw.status ? String(raw.status) : "ok",
          duration_ms: Number.isFinite(duration) ? duration : undefined,
          error: raw.error ? String(raw.error) : undefined,
        });
      }
      continue;
    }
    if (!detail.plugin) continue;
    const duration = Number(detail.duration_ms);
    const entry: ChatFlowCall = {
      step: Number(detail.step ?? calls.length + 1),
      plugin: String(detail.plugin),
      prompt: detail.keyword ? String(detail.keyword) : undefined,
      params: { keyword: detail.keyword ? String(detail.keyword) : "" },
      status: step.status === "running"
        ? "running"
        : String(detail.status ?? step.status ?? "ok"),
      duration_ms: Number.isFinite(duration) ? duration : undefined,
      error: detail.error ? String(detail.error) : undefined,
    };
    const index = calls.findIndex((call) => call.step === entry.step);
    if (index >= 0) {
      const prev = calls[index];
      calls[index] = {
        ...prev,
        ...entry,
        status: entry.status === "running" ? "running" : entry.status,
        duration_ms: entry.duration_ms ?? prev.duration_ms,
      };
    } else {
      calls.push(entry);
    }
  }
  return calls;
};

/** 把任务步骤转换成与 chat_detail.flow 相同结构的 ChatFlow（供 renderFlow 渲染）。 */
export const taskStepsToFlow = (task: ChatTask): ChatFlow => {
  const steps = Array.isArray(task.steps) ? task.steps : [];
  const byStage = new Map<string, TaskStep[]>();
  for (const step of steps) {
    const stage = String(step.stage ?? "");
    if (!(STAGE_ORDER as readonly string[]).includes(stage)) continue;
    const list = byStage.get(stage) ?? [];
    list.push(step);
    byStage.set(stage, list);
  }

  const stages: ChatFlowStage[] = [];
  for (const key of STAGE_ORDER) {
    const list = byStage.get(key);
    if (!list || list.length === 0) continue;
    const times = list.map(stepTime).filter((t): t is number => typeof t === "number");
    const start = times.length > 0 ? Math.min(...times) : undefined;
    const end = times.length > 0 ? Math.max(...times) : undefined;
    const stage: ChatFlowStage = { key, status: stageStatus(list) };
    if (start !== undefined && end !== undefined) {
      stage.start_time = start;
      stage.end_time = end;
      stage.duration_ms = Math.max(0, end - start);
    }
    if (key === "think") {
      const detailSources = list
        .map(asDetail)
        .reverse();
      for (const detail of detailSources) {
        if (!stage.prompts && Array.isArray(detail.prompts)) {
          stage.prompts = detail.prompts.map(String);
        }
        if (!stage.outputs && Array.isArray(detail.outputs)) {
          stage.outputs = detail.outputs.map(String);
        }
        if (stage.prompts || stage.outputs) break;
      }
    }
    if (key === "plugins") {
      const calls = pluginCallsFromSteps(list);
      if (calls.length > 0) stage.calls = calls;
    }
    stages.push(stage);
  }

  const status = task.status === "running"
    ? "running"
    : task.status === "error"
    ? "error"
    : "ok";
  const duration = task.created_at && task.updated_at
    ? Math.max(0, task.updated_at - task.created_at)
    : undefined;
  return { status, stages, duration_ms: duration };
};

/** 运行中的过程卡片 HTML：与最终助手消息同一模板结构（头像行 + 处理流程 + 气泡 + 操作栏）。 */
export const renderTaskCardHtml = (task: ChatTask): string => {
  const flow = taskStepsToFlow(task);
  const flowHtml = renderFlow(flow, { open: true });
  const running = task.status === "running";
  const metaText = running ? `执行中 · ${stageText(task.stage)}` : "完成";
  const bubble = running
    ? `<div class="tpl-chat-bubble markdown-body" data-chat-bubble><div class="tpl-chat-loading flex items-center gap-2"><i class="vg-icon icon-loading" aria-hidden="true"></i><span>${escapeHtml(stageText(task.stage))}</span></div></div>`
    : "";
  return `<div class="flex justify-start" data-role="assistant" data-chat-task data-task-id="${
    escapeHtml(String(task.task_id ?? ""))
  }" data-message-id="task-${escapeHtml(String(task.task_id ?? ""))}">
  <article class="tpl-chat-message flex flex-col gap-2" data-role="assistant">
    <div class="flex items-center gap-2">
      <span class="vg-avatar avatar-size-sm"><span class="vg-avatar-bg">AI</span></span>
      <span class="text-sm font-medium">助手</span>
      <span class="font-size-12 text-muted-foreground">${escapeHtml(metaText)}</span>
    </div>
    ${flowHtml}
    ${bubble}
    <div class="tpl-chat-action-bar flex items-center gap-2">
      <button class="vg-btn btn-icons btn-size-sm" type="button" data-chat-action="copy" aria-label="复制" title="复制">
        <i class="vg-icon icon-copy" aria-hidden="true"></i>
      </button>
    </div>
  </article>
</div>`;
};

export const isNearBottom = (viewport: HTMLElement | null, threshold = 80): boolean => {
  if (!viewport) return false;
  return viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight <= threshold;
};

export const findTaskCard = (taskId: string): HTMLElement | null => {
  const cards = document.querySelectorAll<HTMLElement>("[data-chat-task]");
  for (const node of Array.from(cards)) {
    if (node.getAttribute("data-task-id") === taskId) return node;
  }
  return null;
};

const ensureMessageContainer = (): HTMLElement | null => {
  const parent = document.querySelector("[data-chat-messages]") as HTMLElement | null;
  if (!parent) return null;
  parent.querySelector(".tpl-chat-welcome")?.remove();
  parent.classList.add("chat-messages-scroll");
  let container = parent.querySelector("[data-chat-message-list]") as HTMLElement | null;
  if (!container) {
    container = document.createElement("div");
    container.className = "flex flex-col gap-y-6";
    container.setAttribute("data-chat-message-list", "");
    container.dataset.slot = "chat-message-group";
    parent.appendChild(container);
  }
  return container;
};

/** 步骤签名：步骤数量与最后一步状态相同视为无变化，跳过重绘避免闪烁。 */
const nodeSignature = (task: ChatTask): string => {
  const steps = Array.isArray(task.steps) ? task.steps : [];
  const last = steps[steps.length - 1];
  return [
    task.status,
    task.stage,
    steps.length,
    last?.seq ?? "",
    last?.status ?? "",
    last?.title ?? "",
  ].join("|");
};

const createNode = (html: string): HTMLElement | null => {
  const wrapper = document.createElement("div");
  wrapper.innerHTML = html;
  return wrapper.firstElementChild as HTMLElement | null;
};

/** 新增 / 更新任务过程卡片（按 task_id 定位，保持展开状态与滚动位置）。 */
export const upsertTaskCard = (task: ChatTask): void => {
  const taskId = String(task.task_id ?? "");
  if (!taskId) return;
  const existing = findTaskCard(taskId);
  const signature = nodeSignature(task);
  const viewport = document.querySelector("[data-chat-messages]") as HTMLElement | null;

  if (existing) {
    if (existing.dataset.taskSig === signature) return;
    const stick = isNearBottom(viewport);
    const oldDetails = existing.querySelector<HTMLDetailsElement>("details.tpl-chat-flow");
    const wasOpen = oldDetails ? oldDetails.open : true;
    const next = createNode(renderTaskCardHtml(task));
    if (!next) return;
    next.dataset.taskSig = signature;
    const newDetails = next.querySelector<HTMLDetailsElement>("details.tpl-chat-flow");
    if (newDetails) newDetails.open = wasOpen;
    existing.replaceWith(next);
    if (stick && viewport) {
      requestAnimationFrame(() => {
        viewport.scrollTop = viewport.scrollHeight;
      });
    }
    return;
  }

  const container = ensureMessageContainer();
  if (!container) return;
  const next = createNode(renderTaskCardHtml(task));
  if (!next) return;
  next.dataset.taskSig = signature;
  container.appendChild(next);
  if (viewport) {
    // 首次插入过程卡片：贴底时保持底部（单次立即滚动，避免平滑动画造成跳动）。
    requestAnimationFrame(() => {
      viewport.scrollTop = viewport.scrollHeight;
    });
  }
};

/** 任务结束时原地替换为最终助手消息（保持展开状态与滚动位置）。 */
export const replaceTaskCardWithFinal = (
  taskId: string,
  msg: Message | null,
): void => {
  const existing = findTaskCard(taskId);
  if (!existing) return;
  if (!msg) {
    existing.remove();
    return;
  }
  const viewport = document.querySelector("[data-chat-messages]") as HTMLElement | null;
  const stick = isNearBottom(viewport);
  const oldDetails = existing.querySelector<HTMLDetailsElement>("details.tpl-chat-flow");
  const wasOpen = oldDetails ? oldDetails.open : true;

  const next = createNode(renderMessage(msg));
  if (!next) {
    existing.remove();
    return;
  }
  const newDetails = next.querySelector<HTMLDetailsElement>("details.tpl-chat-flow");
  if (newDetails) newDetails.open = wasOpen;
  existing.replaceWith(next);
  if (stick && viewport) {
    requestAnimationFrame(() => {
      viewport.scrollTop = viewport.scrollHeight;
    });
  }
};

/** 移除任务过程卡片（传 taskId 只移除对应卡片）。 */
export const removeTaskCard = (taskId?: string): void => {
  document.querySelectorAll<HTMLElement>("[data-chat-task]").forEach((node) => {
    if (!taskId || node.getAttribute("data-task-id") === taskId) {
      node.remove();
    }
  });
};
