// rout/task_monitor.ts
// 后台对话任务监控：
// - 轮询 task_status（+ WS 事件触发立即刷新）更新「处理过程」卡片；
// - 任务完成 / 失败时回调调用方渲染结果；
// - 当前对话有运行中任务时，在对话左上角显示闪烁点；
// - 页面 / 会话切换后可通过 restore_task_for_dialogue 恢复运行中任务的展示。
import {
  chatTaskTopic,
  fetchLatestAssistantRow,
  getChatTaskStatus,
  type ChatTask,
} from "../apis/tasks.ts";
import { subscribeChatTopic } from "../apis/chatllm.ts";
import type { ChatFlow } from "../apis/flow.ts";
import type { Message } from "./render_msg.ts";
import { replaceTaskCardWithFinal, removeTaskCard, upsertTaskCard } from "./task_view.ts";

export interface TaskMonitorOptions {
  /** 任务结束（done / error）时触发。 */
  onFinish?: (task: ChatTask) => void;
}

interface TaskController {
  task: ChatTask;
  stop: () => void;
}

const controllers = new Map<string, TaskController>();
const runningByDialogue = new Map<string, number>();
let currentViewUid = "";
let dotStyleInjected = false;

const injectDotStyle = () => {
  if (dotStyleInjected || typeof document === "undefined") return;
  dotStyleInjected = true;
  if (document.getElementById("chat-running-dot-style")) return;
  const style = document.createElement("style");
  style.id = "chat-running-dot-style";
  style.textContent =
    "@keyframes chat-running-dot-pulse{0%,100%{opacity:.3;transform:scale(.85)}50%{opacity:1;transform:scale(1.2)}}" +
    ".chat-running-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#f59e0b;margin-right:6px;flex-shrink:0;animation:chat-running-dot-pulse 1s ease-in-out infinite;}";
  document.head.appendChild(style);
};

const ensureDotNode = (): HTMLElement | null => {
  const header = document.getElementById("chat-header");
  if (!header) return null;
  let dot = header.querySelector<HTMLElement>("#chat-running-dot");
  if (dot) return dot;
  const title = header.querySelector("#chat-header-title");
  const wrap = title?.parentElement;
  if (!wrap) return null;
  dot = document.createElement("span");
  dot.id = "chat-running-dot";
  dot.className = "chat-running-dot";
  dot.title = "任务执行中";
  dot.setAttribute("aria-label", "任务执行中");
  dot.hidden = true;
  wrap.insertBefore(dot, wrap.firstChild);
  return dot;
};

/** 刷新「当前对话左上角」的运行中闪烁点。 */
export const refresh_running_dot = (): void => {
  injectDotStyle();
  const dot = ensureDotNode();
  if (!dot) return;
  const running = currentViewUid
    ? (runningByDialogue.get(currentViewUid) ?? 0) > 0
    : false;
  dot.hidden = !running;
};

/** 当前对话视图（用于闪烁点与完成提示判断）。 */
export const set_task_view_uid = (uid: string): void => {
  currentViewUid = (uid ?? "").trim();
  refresh_running_dot();
};

export const get_task_view_uid = (): string => currentViewUid;

const markRunning = (dialogueId: string, delta: number) => {
  if (!dialogueId) return;
  const prev = runningByDialogue.get(dialogueId) ?? 0;
  const next = Math.max(0, prev + delta);
  if (next === 0) runningByDialogue.delete(dialogueId);
  else runningByDialogue.set(dialogueId, next);
  refresh_running_dot();
};

/**
 * 开始监控一个任务：立即渲染过程卡片，随后按 400ms 轮询（+ WS 事件触发）
 * 更新步骤；任务结束后移除卡片并回调 `onFinish`。
 */
export const monitor_task = (
  task: ChatTask,
  options: TaskMonitorOptions = {},
): void => {
  if (!task?.task_id) return;
  const existing = controllers.get(task.task_id);
  if (existing) {
    existing.task = task;
    upsertTaskCard(task);
    return;
  }

  let latest = task;
  let stopped = false;
  let unsubscribe: (() => void) | null = null;
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  const dialogueId = String(task.dialogue_id ?? "");
  const taskId = String(task.task_id);

  if (latest.status === "running") markRunning(dialogueId, 1);

  const cleanup = () => {
    if (stopped) return;
    stopped = true;
    if (pollTimer !== null) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    unsubscribe?.();
    unsubscribe = null;
    controllers.delete(taskId);
  };

  const apply = (next: ChatTask) => {
    if (stopped) return;
    const wasRunning = latest.status === "running";
    latest = next;
    if (next.status === "running") {
      upsertTaskCard(next);
      return;
    }
    if (wasRunning && next.status !== "running") markRunning(dialogueId, -1);
    cleanup();
    options.onFinish?.(next);
  };

  const pollOnce = async () => {
    if (stopped) return;
    try {
      const next = await getChatTaskStatus({ task_id: taskId });
      if (stopped || !next) return;
      apply(next);
    } catch (error) {
      console.warn("[task] 查询任务状态失败:", error);
    }
  };

  // WS 事件订阅（新版 webdx）：收到推送立即刷新状态；旧版返回空函数，由轮询兜底。
  unsubscribe = subscribeChatTopic(chatTaskTopic(dialogueId), (payload) => {
    if (stopped) return;
    const event = payload as { task_id?: string } | null;
    if (!event || (event.task_id && String(event.task_id) !== taskId)) return;
    void pollOnce();
  });

  controllers.set(taskId, {
    task: latest,
    stop: () => {
      if (stopped) return;
      cleanup();
      if (latest.status === "running") markRunning(dialogueId, -1);
      removeTaskCard(taskId);
    },
  });

  upsertTaskCard(latest);
  pollTimer = setInterval(() => {
    void pollOnce();
  }, 400);
  void pollOnce();
};

/**
 * 打开 / 恢复对话时调用：若该对话存在运行中任务，恢复过程卡片并继续监控。
 */
export const restore_task_for_dialogue = async (
  dialogueId: string,
  options: TaskMonitorOptions = {},
): Promise<void> => {
  const uid = (dialogueId ?? "").trim();
  if (!uid) return;
  try {
    const task = await getChatTaskStatus({ uuid: uid });
    if (!task || task.status !== "running") return;
    if (controllers.has(task.task_id)) return;
    monitor_task(task, options);
  } catch (error) {
    console.warn("[task] 恢复运行中任务失败:", error);
  }
};

/** 移除任务监控（供测试 / 清理使用）。 */
export const stop_task_monitor = (taskId: string): void => {
  controllers.get(taskId)?.stop();
};

/**
 * 任务结束收尾：把过程卡片原地替换为最终助手消息（不整页重载消息列表）。
 * 错误时替换为错误提示消息；成功时读取 chat_detail 最新 assistant 消息行渲染。
 */
export const finalize_task_card = async (task: ChatTask): Promise<void> => {
  const taskId = String(task.task_id ?? "");
  if (!taskId) return;
  if (task.status === "error") {
    replaceTaskCardWithFinal(taskId, {
      role: "assistant",
      content: `执行失败：${task.error || "请稍后重试"}`,
      messageId: `error-${taskId}`,
    });
    return;
  }
  let msg: Message | null = null;
  try {
    const row = await fetchLatestAssistantRow(task.dialogue_id);
    if (row) {
      msg = {
        role: "assistant",
        content: row.content ?? "",
        html: row.content_html || undefined,
        flow: row.flow as ChatFlow | undefined,
        messageId: String(row.id ?? taskId),
        files: [],
      };
    }
  } catch (error) {
    console.warn("[task] 读取最终回复失败:", error);
  }
  if (!msg) {
    msg = {
      role: "assistant",
      content: task.result?.content || "已完成",
      messageId: `task-final-${taskId}`,
      files: [],
    };
  }
  replaceTaskCardWithFinal(taskId, msg);
};

if (typeof globalThis !== "undefined" && typeof document !== "undefined") {
  currentViewUid = new URLSearchParams(globalThis.location.search).get("uid") || "";
  // deno-lint-ignore no-explicit-any
  const g = globalThis as any;
  if (!g.__chatTaskSessionBound) {
    g.__chatTaskSessionBound = true;
    globalThis.addEventListener("chat-session-change", (event) => {
      const detail = (event as CustomEvent<{ uid?: string }>).detail ?? {};
      set_task_view_uid(String(detail.uid ?? ""));
    });
  }
}
