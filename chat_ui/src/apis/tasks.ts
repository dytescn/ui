// src/apis/tasks.ts
// 异步对话任务：chatllm 的 post_task_start / post_task_status / post_task_list。
// 任务在 chatllm 后台线程执行，步骤事件可实时获取（WS 推送或轮询），
// 页面切换 / 会话切换不会中断任务。
import { callChatllm } from "./chatllm.ts";

export interface TaskStep {
  seq?: number;
  stage?: string;
  status?: string;
  title?: string;
  detail?: unknown;
  time?: number;
}

export type ChatTaskStatus = "running" | "done" | "error" | string;

export interface ChatTask {
  task_id: string;
  dialogue_id: string;
  status: ChatTaskStatus;
  stage?: string;
  steps?: TaskStep[];
  result?: { content?: string } | null;
  error?: string | null;
  event_seq?: number;
  created_at?: number;
  updated_at?: number;
}

/** 任务事件订阅 topic（与 chatllm / cyctron 约定一致）。 */
export const chatTaskTopic = (dialogueId: string) =>
  `chatllm:dialogue:${dialogueId}`;

export interface StartTaskParams {
  prompt: string;
  uuid?: string;
  title?: string;
  files?: unknown[];
  show_status?: number;
  display_prompt?: string;
  plugin_uuid?: string;
  skip_plugins?: boolean;
}

/** 创建后台对话任务，立即返回 `{ task_id, uuid, created }`。 */
export const startChatTask = (
  params: StartTaskParams,
): Promise<{ task_id: string; uuid: string; created: boolean }> =>
  callChatllm<{ task_id: string; uuid: string; created: boolean }>(
    "task_start",
    params,
  );

/** 查询任务：可按 task_id，或按对话 uuid（返回进行中 / 最近任务）。 */
export const getChatTaskStatus = async (params: {
  task_id?: string;
  uuid?: string;
}): Promise<ChatTask | null> => {
  const data = await callChatllm<{ task?: ChatTask | null }>("task_status", params);
  return data?.task ?? null;
};

/** 列出进行中的任务（可按对话 uuid 过滤）。 */
export const listChatTasks = async (uuid?: string): Promise<ChatTask[]> => {
  const data = await callChatllm<{ list?: ChatTask[] }>(
    "task_list",
    uuid ? { uuid } : {},
  );
  return Array.isArray(data?.list) ? data.list : [];
};

/** 任务结束时读取该对话最新一条 assistant 消息行（含 content_html / flow）。 */
export interface AssistantReplyRow {
  id: number | string;
  role: string;
  content?: string;
  content_html?: string;
  flow?: unknown;
}

export const fetchLatestAssistantRow = async (
  dialogueId: string,
): Promise<AssistantReplyRow | null> => {
  const detail = await callChatllm<{
    messages?: { list?: AssistantReplyRow[] };
  }>("chat_detail", { uuid: dialogueId, limit: 20 });
  const list = detail?.messages?.list ?? [];
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i]?.role === "assistant") return list[i];
  }
  return null;
};
