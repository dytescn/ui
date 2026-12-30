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
  task_start: "post_task_start",
  task_status: "post_task_status",
  task_list: "post_task_list",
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

/**
 * 订阅 chatllm 任务事件 topic。
 *
 * 优先使用 webdx 新版 `DxSocket.subscribe`；若当前 webdx 版本没有该方法，
 * 则用独立的 WebSocket 连接向 cyctron 发送 `subscribe` 命令并接收 `event` 推送。
 */
export const subscribeChatTopic = (
  topic: string,
  handler: (payload: unknown) => void,
): (() => void) => {
  const candidate = socket as unknown as {
    subscribe?: (topic: string, handler: (payload: unknown) => void) => () => void;
  };
  if (typeof candidate.subscribe === "function") {
    try {
      return candidate.subscribe(topic, handler);
    } catch (error) {
      console.warn("[chatllm] 订阅任务事件失败，使用独立事件连接:", error);
    }
  }
  return subscribeTopicViaEventSocket(topic, handler);
};

// ---------- 独立事件 WebSocket 连接（订阅 chatllm 任务事件） ----------

const topicHandlers = new Map<string, Set<(payload: unknown) => void>>();
let eventSocket: WebSocket | null = null;
let eventSocketConnecting = false;
let eventSocketReconnectTimer: ReturnType<typeof setTimeout> | null = null;

const eventSocketUrl = (): string => {
  const loc = globalThis.location;
  if (!loc) return "ws://127.0.0.1:44944/soket";
  const proto = loc.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${loc.host}/soket`;
};

const sendEventCommand = (cmd: Record<string, unknown>): void => {
  if (!eventSocket || eventSocket.readyState !== 1) return;
  try {
    eventSocket.send(JSON.stringify(cmd));
  } catch (error) {
    console.warn("[chatllm] 事件订阅命令发送失败:", error);
  }
};

const ensureEventSocket = (): void => {
  if (eventSocket || eventSocketConnecting) return;
  if (typeof WebSocket === "undefined") return;
  eventSocketConnecting = true;
  let ws: WebSocket;
  try {
    ws = new WebSocket(eventSocketUrl());
  } catch (error) {
    eventSocketConnecting = false;
    console.warn("[chatllm] 建立任务事件连接失败:", error);
    return;
  }
  eventSocket = ws;
  ws.addEventListener("open", () => {
    eventSocketConnecting = false;
    // 重连 / 首次连接后重新订阅所有 topic。
    for (const topic of topicHandlers.keys()) {
      sendEventCommand({ cmd: "subscribe", uuid: topic });
    }
  });
  ws.addEventListener("message", (event) => {
    try {
      const msg = JSON.parse(String(event.data)) as {
        type?: string;
        data?: { topic?: string; payload?: unknown };
      };
      if (msg?.type !== "event" || !msg.data?.topic) return;
      const handlers = topicHandlers.get(String(msg.data.topic));
      if (!handlers) return;
      for (const fn of [...handlers]) {
        try {
          fn(msg.data.payload);
        } catch (error) {
          console.warn("[chatllm] 任务事件回调失败:", error);
        }
      }
    } catch {
      // 忽略非 JSON 消息
    }
  });
  const onGone = () => {
    eventSocketConnecting = false;
    if (eventSocket === ws) eventSocket = null;
    if (topicHandlers.size > 0) {
      if (eventSocketReconnectTimer !== null) clearTimeout(eventSocketReconnectTimer);
      eventSocketReconnectTimer = setTimeout(() => {
        eventSocketReconnectTimer = null;
        if (topicHandlers.size > 0) ensureEventSocket();
      }, 1000);
    }
  };
  ws.addEventListener("close", onGone);
  ws.addEventListener("error", () => {
    try {
      ws.close();
    } catch {
      // ignore
    }
  });
};

const subscribeTopicViaEventSocket = (
  topic: string,
  handler: (payload: unknown) => void,
): (() => void) => {
  if (!topic) return () => {};
  let handlers = topicHandlers.get(topic);
  const isNew = !handlers;
  if (!handlers) {
    handlers = new Set();
    topicHandlers.set(topic, handlers);
  }
  handlers.add(handler);
  ensureEventSocket();
  if (isNew && eventSocket && eventSocket.readyState === 1) {
    sendEventCommand({ cmd: "subscribe", uuid: topic });
  }
  let removed = false;
  return () => {
    if (removed) return;
    removed = true;
    const current = topicHandlers.get(topic);
    if (!current) return;
    current.delete(handler);
    if (current.size === 0) {
      topicHandlers.delete(topic);
      sendEventCommand({ cmd: "unsubscribe", uuid: topic });
    }
  };
};
