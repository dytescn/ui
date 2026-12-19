// src/apis/cloud.ts
// 对话发送：post_message 只写消息，回复内容通过 get_dialogue 读取。
import { callChatllm } from "./chatllm.ts";

export interface ChatReply {
  uuid: string;
  created: boolean;
  content: string;
  content_html: string;
}

export interface OutgoingFile {
  uuid: string;
  name: string;
  size: number;
  extra: string;
  /** 本地原始路径：供本地插件处理，云端不使用 */
  path: string;
}

interface DetailMessage {
  role: string;
  content: string;
  content_html?: string;
}

interface DialogueDetail {
  dialogue: Record<string, unknown>;
  messages: { list: DetailMessage[] };
}

/**
 * 发送一条用户消息。
 * - sessionId 为空：chatllm 自动新建对话，并在返回中给出 uuid
 * - sessionId 非空：在该对话中续聊
 */
export async function sendMessage(
  sessionId: string,
  userContent: string,
  options?: {
    title?: string;
    pluginUuid?: string;
    files?: OutgoingFile[];
    /** 指定 uuid 新建对话时的显示状态（1 显示，2 隐藏） */
    showStatus?: number;
  },
): Promise<ChatReply> {
  const payload: Record<string, unknown> = { prompt: userContent };
  if (sessionId) payload.uuid = sessionId;
  if (options?.title) payload.title = options.title;
  if (options?.pluginUuid) payload.plugin_uuid = options.pluginUuid;
  if (options?.showStatus !== undefined) payload.show_status = options.showStatus;
  if (options?.files?.length) payload.files = options.files;

  const sent = await callChatllm<{ uuid: string; created: boolean }>("chat", payload);

  // chatllm 已把云端回复写成 assistant 消息，这里取最新一条。
  const detail = await callChatllm<DialogueDetail>("chat_detail", {
    uuid: sent.uuid,
    limit: 20,
  });
  const list = detail.messages?.list ?? [];
  const reply = [...list].reverse().find((item) => item.role === "assistant");

  return {
    uuid: sent.uuid,
    created: sent.created,
    content: reply?.content ?? "",
    content_html: reply?.content_html ?? "",
  };
}
