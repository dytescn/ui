// rout/task_view.ts
// 对话任务「处理过程」卡片：在消息列表中逐步展示每一步执行过程。
import { escapeHtml } from "../utils/display.ts";
import type { ChatTask, TaskStep } from "../apis/tasks.ts";

const STAGE_LABELS: Record<string, string> = {
  queued: "排队中",
  think: "理解需求",
  plugins: "调用插件",
  reply: "生成回复",
  done: "完成",
  error: "失败",
};

const STATUS_LABELS: Record<string, string> = {
  running: "执行中",
  done: "完成",
  ok: "完成",
  error: "失败",
  skipped: "跳过",
};

const STATUS_ICONS: Record<string, string> = {
  running: "⏳",
  done: "✓",
  ok: "✓",
  error: "✕",
  skipped: "–",
};

const stageLabel = (stage?: string) => {
  const key = String(stage ?? "");
  return STAGE_LABELS[key] ?? (key || "处理中");
};

const statusLabel = (status?: string) => {
  const key = String(status ?? "");
  return STATUS_LABELS[key] ?? (key || "");
};

const formatTime = (time?: number): string => {
  if (!time || !Number.isFinite(time)) return "";
  const d = new Date(time);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

/** 从步骤 detail 中提取可读摘要行。 */
const detailLines = (step: TaskStep): { label: string; text: string }[] => {
  const detail = step.detail;
  if (!detail || typeof detail !== "object" || Array.isArray(detail)) {
    if (detail === undefined || detail === null || detail === "") return [];
    return [{ label: "详情", text: String(detail) }];
  }
  const d = detail as Record<string, unknown>;
  const lines: { label: string; text: string }[] = [];
  if (Array.isArray(d.prompts) && d.prompts.length > 0) {
    lines.push({ label: "关键词", text: d.prompts.map(String).join(" / ") });
  }
  if (d.keyword) lines.push({ label: "检索词", text: String(d.keyword) });
  if (d.plugin) lines.push({ label: "插件", text: String(d.plugin) });
  if (d.mode) {
    const modeText = d.mode === "cloud"
      ? "云端模型"
      : d.mode === "plugin"
      ? "插件回复"
      : String(d.mode);
    lines.push({ label: "方式", text: modeText });
  }
  if (d.outputs !== undefined) {
    lines.push({
      label: "输出",
      text: Array.isArray(d.outputs) ? `${d.outputs.length} 项` : String(d.outputs),
    });
  }
  if (d.duration_ms !== undefined) {
    lines.push({ label: "耗时", text: `${d.duration_ms} ms` });
  }
  if (d.error) lines.push({ label: "错误", text: String(d.error) });
  if (lines.length === 0) {
    lines.push({ label: "详情", text: JSON.stringify(d) });
  }
  return lines.slice(0, 4);
};

const renderTaskStep = (step: TaskStep): string => {
  const status = String(step.status ?? "");
  const icon = STATUS_ICONS[status] ?? "·";
  const title = escapeHtml(String(step.title ?? stageLabel(step.stage)));
  const meta = [statusLabel(status), formatTime(step.time)]
    .filter(Boolean)
    .join(" · ");
  const rows = detailLines(step)
    .map((line) =>
      `<div class="tpl-chat-flow-row"><span class="tpl-chat-flow-label">${
        escapeHtml(line.label)
      }</span><pre class="tpl-chat-flow-pre">${escapeHtml(line.text)}</pre></div>`
    )
    .join("");
  return `<section class="tpl-chat-flow-stage" data-stage="${
    escapeHtml(String(step.stage ?? ""))
  }" data-status="${escapeHtml(status)}">
  <header class="tpl-chat-flow-stage-head">
    <span class="tpl-chat-flow-stage-title">${icon} ${title}</span>
    <span class="tpl-chat-flow-stage-meta">${escapeHtml(meta)}</span>
  </header>
  ${rows ? `<div class="tpl-chat-flow-stage-body">${rows}</div>` : ""}
</section>`;
};

/** 渲染任务处理过程卡片（与消息列表中的助手消息同宽）。 */
export const renderTaskCardHtml = (task: ChatTask): string => {
  const steps = Array.isArray(task.steps) ? task.steps : [];
  const status = String(task.status ?? "running");
  const meta = [
    statusLabel(status),
    stageLabel(task.stage),
    task.error ? String(task.error) : "",
  ].filter(Boolean).join(" · ");
  const stepsHtml = steps.length > 0
    ? steps.map(renderTaskStep).join("")
    : `<section class="tpl-chat-flow-stage" data-status="running">
  <header class="tpl-chat-flow-stage-head">
    <span class="tpl-chat-flow-stage-title">⏳ 正在开始…</span>
  </header>
</section>`;
  return `<div class="flex justify-start" data-chat-task data-task-id="${
    escapeHtml(String(task.task_id ?? ""))
  }">
  <article class="tpl-chat-message flex flex-col gap-2" data-role="assistant">
    <div class="flex items-center gap-2">
      <span class="vg-avatar avatar-size-sm"><span class="vg-avatar-bg">AI</span></span>
      <span class="text-sm font-medium">助手</span>
      <span class="font-size-12 text-muted-foreground">${escapeHtml(meta)}</span>
    </div>
    <details class="tpl-chat-reasoning tpl-chat-flow" open data-flow-status="${
    escapeHtml(status)
  }">
      <summary>
        <i class="vg-icon icon-task" aria-hidden="true"></i>
        <span>处理过程</span>
        <span class="font-size-12">${steps.length} 步</span>
      </summary>
      <div class="tpl-chat-flow-stages">${stepsHtml}</div>
    </details>
  </article>
</div>`;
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

/** 新增 / 更新任务过程卡片（按 task_id 定位）。 */
export const upsertTaskCard = (task: ChatTask): void => {
  const container = ensureMessageContainer();
  if (!container) return;
  const html = renderTaskCardHtml(task);
  const taskId = String(task.task_id ?? "");
  const existing = Array.from(
    container.querySelectorAll<HTMLElement>("[data-chat-task]"),
  ).find((node) => node.getAttribute("data-task-id") === taskId);
  if (existing) {
    existing.outerHTML = html;
    return;
  }
  container.insertAdjacentHTML("beforeend", html);
  const viewport = document.querySelector("[data-chat-messages]") as HTMLElement | null;
  if (viewport) {
    requestAnimationFrame(() => {
      viewport.scrollTo({ top: viewport.scrollHeight, behavior: "smooth" });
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
