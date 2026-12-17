// src/apis/chat.ts
// 设备 → AI 对话：通过 chatllm 查找 / 新建设备相关对话。
// 与 chat_ui 一致，走 WebSocket /soket（lib=chatllm，symbol=post_dialogue_list）。
//
// 设备与对话的绑定关系持久化在 info_lib 的 setting 表：
//   key   = device_chat_<uuid 中的 - 替换为 _>
//   value = 该设备专属对话的 uuid
// 这样即使用户修改了对话标题，点击「管理」也能精准复用同一个对话。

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

// ---------- 设备 ↔ 对话绑定（info_lib setting） ----------

const DEVICE_CHAT_KEY_PREFIX = "device_chat_";

/** info_lib setting 键：把 uuid 里的 `-` 换成 `_`，避免键名中的分隔歧义。 */
export function deviceDialogueKey(uuid: string): string {
  return `${DEVICE_CHAT_KEY_PREFIX}${String(uuid).trim().replace(/-/g, "_")}`;
}

interface InfoResponse {
  code: number;
  data?: unknown;
  msg?: string;
}

/** 通过 cyctron HTTP 调 info_lib（setting 读写）。 */
async function callInfoLib(symbol: string, body: object): Promise<InfoResponse> {
  const loc = globalThis.location;
  if (!loc) throw new Error("no location");
  const res = await fetch(`${loc.origin}/info_lib`, {
    method: "POST",
    headers: {
      "Content-Type": "application/libary",
      "FFI-Symbol": symbol,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`info_lib HTTP ${res.status}`);
  return await res.json() as InfoResponse;
}

async function getMappedDialogueId(deviceUuid: string): Promise<string | null> {
  try {
    const res = await callInfoLib("info_get", {
      key: deviceDialogueKey(deviceUuid),
    });
    if (res.code === 200 || res.code === 0) {
      const data = res.data as { value?: unknown } | undefined;
      const value = String(data?.value ?? "").trim();
      return value || null;
    }
  } catch {
    // info_lib 不可用时退化为按标题查找，不阻断点击管理。
  }
  return null;
}

async function saveMappedDialogueId(
  deviceUuid: string,
  dialogueId: string,
): Promise<void> {
  const key = deviceDialogueKey(deviceUuid);
  try {
    const res = await callInfoLib("info_post", {
      key,
      title: `设备对话 ${deviceUuid.slice(0, 8)}`,
      value: dialogueId,
      value_type: "string",
      description: "设备管理对话绑定（device_ui 自动维护）",
    });
    if (res.code === 409100) {
      await callInfoLib("info_update", { key, value: dialogueId });
    }
  } catch {
    // 映射写入失败不影响本次打开对话；下次仍可退回标题/首条消息匹配。
  }
}

/** 校验绑定对话仍然存在（未被删除）。 */
async function dialogueExists(dialogueId: string): Promise<boolean> {
  try {
    const detail = await callChatllm<{ dialogue?: unknown }>(
      "post_chat_detail",
      { uuid: dialogueId, limit: 1 },
    );
    return Boolean(detail?.dialogue);
  } catch {
    return false;
  }
}

/** 旧对话（标题被改过）兜底：扫描最近对话的首条消息是否包含设备 uuid。 */
async function findDialogueByFirstMessage(
  deviceUuid: string,
): Promise<DialogueSummary | null> {
  try {
    const page = await callChatllm<{ list?: DialogueSummary[] }>(
      "post_dialogue_list",
      { page: 1, page_size: 50 },
    );
    const list = Array.isArray(page?.list) ? page.list : [];
    for (const item of list.slice(0, 30)) {
      if (!item?.id) continue;
      try {
        const detail = await callChatllm<{
          messages?: { list?: Array<{ content?: string }> };
        }>("post_chat_detail", { uuid: item.id, limit: 20 });
        const messages = detail?.messages?.list ?? [];
        if (messages.some((msg) => String(msg?.content ?? "").includes(deviceUuid))) {
          return item;
        }
      } catch {
        continue;
      }
    }
  } catch {
    // 列表读取失败时由调用方按“无已有对话”处理。
  }
  return null;
}

/** 按绑定 / 标题查找已为该设备创建的对话。 */
export async function findDeviceDialogue(
  device: DeviceChatTarget,
): Promise<DialogueSummary | null> {
  const uuid = String(device.uuid ?? device.id ?? "").trim();
  if (!uuid) return null;

  // 1) 优先使用持久化绑定（不受标题修改影响）。
  const mappedId = await getMappedDialogueId(uuid);
  if (mappedId && await dialogueExists(mappedId)) {
    return { id: mappedId };
  }

  // 2) 旧数据兼容：按标题关键词查找（精确标题优先，其次包含关键词）。
  const title = deviceChatTitle(device);
  const keyword = `设备 ${deviceShortId(device)}`;
  const page = await callChatllm<{ list?: DialogueSummary[] }>(
    "post_dialogue_list",
    { keyword, page: 1, page_size: 50 },
  );
  const list = Array.isArray(page?.list) ? page.list : [];
  const hit = list.find((item) => item?.title === title) ??
    list.find((item) => String(item?.title ?? "").includes(keyword)) ??
    null;
  if (hit?.id) {
    await saveMappedDialogueId(uuid, hit.id);
    return hit;
  }

  // 3) 兜底：标题被手动改过的旧设备对话，用首条消息里的设备编号识别。
  const found = await findDialogueByFirstMessage(uuid);
  if (found?.id) {
    await saveMappedDialogueId(uuid, found.id);
    return found;
  }
  return null;
}

/** 优先返回已有设备对话 id；没有则返回 null（由调用方带 autoSend 新建）。 */
export async function resolveDeviceDialogueId(
  device: DeviceChatTarget,
): Promise<string | null> {
  const existing = await findDeviceDialogue(device);
  return existing?.id ?? null;
}
