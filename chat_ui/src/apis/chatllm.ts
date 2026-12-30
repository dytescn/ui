// src/apis/chatllm.ts
// chatllm 能力库统一入口：通过 webdx 的 DxSocket 走 cyctron /soket。
// 对话不再使用 HTTP（/chatllm），也不再直接访问 /database。
import { DxSocket } from "@funxdata/webdx/dxsoket";

// 跟随宿主页面自身的地址，避免 Piksel 换端口后仍然连到硬编码的 44944。
const SOCKET_URL = (() => {
  const loc = globalThis.location;
  if (!loc) return "ws://127.0.0.1:44944/soket";
  const proto = loc.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${loc.host}/soket`;
})();

/** 业务短名 -> chatllm 最新导出符号 */
const SYMBOLS: Record<string, string> = {
  chat: "post_message",
  dialogue_list: "post_dialogue_list",
  dialogue_search: "post_dialogue_search",
  dialogue_update: "post_dialogue_update",
  chat_detail: "post_chat_detail",
  tag_list: "post_tag_list",
  tag_create: "post_tag_create",
  tag_update: "post_tag_update",
  tag_delete: "post_tag_delete",
  dialogue_tag_list: "post_dialogue_tag_list",
  dialogue_tag_set: "post_dialogue_tag_set",
};

const socket = new DxSocket(SOCKET_URL, {
  maxReconnectAttempts: 10,
  reconnectDelay: 1000,
  reconnectJitter: 0.2,
  connectTimeout: 10000,
});

export class ChatllmError extends Error {
  code?: number;

  constructor(message: string, code?: number) {
    super(message);
    this.name = "ChatllmError";
    this.code = code;
  }
}

/** 通过 /soket 调用任意 libary（lib = chatllm / plugin_lib / info_lib ...）。 */
export async function callLibrary<T>(
  lib: string,
  symbol: string,
  payload: unknown = {},
  timeoutMs = 15000,
): Promise<T> {
  const response = await socket.call<{ code: number; data: T; msg: string }>(
    lib,
    symbol,
    payload,
    { timeoutMs },
  );

  if (!response.ok) {
    throw new ChatllmError(
      `${lib} ${symbol} 调用失败 (code=${response.code}): ${response.error ?? "unknown"}`,
      response.code,
    );
  }

  const result = response.result;
  if (!result || (result.code !== 200 && result.code !== 0)) {
    throw new ChatllmError(
      `${lib} ${symbol} 失败 (code=${result?.code}): ${result?.msg ?? "unknown"}`,
      result?.code,
    );
  }

  return result.data;
}

/**
 * 通过 socket 调用 chatllm。
 * `symbol` 传 HTTP 模式的短名（如 `chat`）或完整符号（如 `post_message`）。
 */
export async function callChatllm<T>(
  symbol: string,
  payload: unknown = {},
): Promise<T> {
  const wire = SYMBOLS[symbol] ?? (symbol.startsWith("post_") ? symbol : `post_${symbol}`);
  const timeoutMs = symbol === "chat" || wire === "post_message" ? 120000 : 15000;
  return await callLibrary<T>("chatllm", wire, payload, timeoutMs);
}
