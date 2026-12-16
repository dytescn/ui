// src/apis/chat.ts
// 设备 → AI 对话：通过 chatllm 查找 / 新建设备相关对话。
// 与 chat_ui 一致，走 WebSocket /soket（lib=chatllm，symbol=post_dialogue_list）。

import { DxSocket } from "@funxdata/webdx/dxsoket";

const SOCKET_URL = (() => {
  const loc = globalThis.location;
  if (!loc) return "ws://127.0.0.1:44944/soket";
  const proto = loc.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${loc.host}/soket`;
})();

export interface DialogueSummary {
  id: string;
  title?: string;
  updated_at?: string;
  [key: string]: unknown;
}

interface ChatCallResult {
  ok: boolean;
  code: number;
  result?: { code: number; data: unknown; msg?: string };
  error?: string;
}

type ChatCall = (
  symbol: string,
  body: object,
  timeoutMs: number,
) => Promise<ChatCallResult>;

// 首次真正调用时才创建连接，避免仅导入模块（如单元测试）就发起 WebSocket。
let socket: DxSocket | null = null;
const getSocket = (): DxSocket => {
  if (!socket) {
    socket = new DxSocket(SOCKET_URL, {
      maxReconnectAttempts: 10,
      reconnectDelay: 1000,
      reconnectJitter: 0.2,
      connectTimeout: 10000,
    });
  }
  return socket;
};

const defaultCall: ChatCall = (symbol, body, timeoutMs) =>
  getSocket().call<{ code: number; data: unknown; msg?: string }>(
    "chatllm",
    symbol,
    body,
    { timeoutMs },
  ) as Promise<ChatCallResult>;

let callImpl: ChatCall = defaultCall;

/** 测试注入：传 null 恢复默认的 WebSocket 调用。 */
export function setChatCallForTest(fn: ChatCall | null) {
  callImpl = fn ?? defaultCall;
}

async function callChatllm<T>(
  symbol: string,
  body: object = {},
  timeoutMs = 15000,
): Promise<T> {
  const response = await callImpl(symbol, body, timeoutMs);
  if (!response.ok) {
    throw new Error(
      `chatllm ${symbol} 调用失败 (code=${response.code}): ${
        response.error ?? "unknown"
      }`,
    );
  }
  const raw = response.result;
  if (!raw || (raw.code !== 200 && raw.code !== 0)) {
    throw new Error(
      `chatllm ${symbol} 失败 (code=${raw?.code}): ${raw?.msg ?? "unknown error"}`,
    );
  }
  return raw.data as T;
}

export interface DeviceChatTarget {
  uuid?: string;
  id?: number | string;
  name?: string;
  ip?: string;
}

function deviceShortId(device: DeviceChatTarget): string {
  return String(device.uuid ?? device.id ?? "unknown").slice(0, 8);
}

/** 设备对话标题（不超过 chat 自动生成的 30 字标题长度）。 */
export function deviceChatTitle(device: DeviceChatTarget): string {
  const name = String(device.name ?? "未命名设备").trim() || "未命名设备";
  return `设备 ${deviceShortId(device)}·${name}`.slice(0, 30);
}

/** 新建设备对话时自动发送的第一条消息；前 30 字与 deviceChatTitle 完全一致。 */
export function deviceChatMessage(device: DeviceChatTarget): string {
  const title = deviceChatTitle(device);
  const ip = String(device.ip ?? "").trim();
  const id = String(device.uuid ?? device.id ?? "");
  const detail = ip ? `IP ${ip}，编号 ${id}` : `编号 ${id}`;
  return `${title}：请帮我查看并管理这台设备（${detail}）。`;
}

/** 按标题查找已为该设备创建的对话。 */
export async function findDeviceDialogue(
  device: DeviceChatTarget,
): Promise<DialogueSummary | null> {
  const title = deviceChatTitle(device);
  const keyword = `设备 ${deviceShortId(device)}`;
  const page = await callChatllm<{ list?: DialogueSummary[] }>(
    "post_dialogue_list",
    { keyword, page: 1, page_size: 50 },
  );
  const list = Array.isArray(page?.list) ? page.list : [];
  return list.find((item) => item?.title === title) ?? null;
}

/** 优先返回已有设备对话 id；没有则返回 null（由调用方带 autoSend 新建）。 */
export async function resolveDeviceDialogueId(
  device: DeviceChatTarget,
): Promise<string | null> {
  const existing = await findDeviceDialogue(device);
  return existing?.id ?? null;
}
