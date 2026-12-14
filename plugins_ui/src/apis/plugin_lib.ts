// src/apis/plugin_lib.ts
// 统一的 plugin_lib 调用入口。
//
// plugin_lib 1.1.0 的导出符号没有 post_ 前缀（get_plugins / patch_plugins /
// delete_plugins / install_plugin …），而 cyctron 的 HTTP 通道会把请求方法
// 拼到符号前（POST get_plugins -> post_get_plugins），无法命中。
// 因此这里改走 WebSocket /soket：worker 直接按 symbol 调用库导出。

import { DxSocket } from "@funxdata/webdx/dxsoket";

const SOCKET_URL = (() => {
  const loc = globalThis.location;
  if (!loc) return "ws://127.0.0.1:44944/soket";
  const proto = loc.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${loc.host}/soket`;
})();

interface PluginLibResponse<T> {
  code: number;
  data: T;
  msg: string;
}

interface PluginCallResult {
  ok: boolean;
  code: number;
  result?: PluginLibResponse<unknown>;
  error?: string;
}

type PluginCall = (
  symbol: string,
  body: object,
  timeoutMs: number,
) => Promise<PluginCallResult>;

const socket = new DxSocket(SOCKET_URL, {
  maxReconnectAttempts: 10,
  reconnectDelay: 1000,
  reconnectJitter: 0.2,
  connectTimeout: 10000,
});

const defaultCall: PluginCall = (symbol, body, timeoutMs) =>
  socket.call<PluginLibResponse<unknown>>("plugin_lib", symbol, body, {
    timeoutMs,
  }) as Promise<PluginCallResult>;

let callImpl: PluginCall = defaultCall;

/** 测试注入：传 null 恢复默认的 WebSocket 调用。 */
export function setPluginLibCallForTest(fn: PluginCall | null) {
  callImpl = fn ?? defaultCall;
}

export const callPluginLib = async <T>(
  symbol: string,
  body: object = {},
  timeoutMs = 15000,
): Promise<T> => {
  const response = await callImpl(symbol, body, timeoutMs);

  if (!response.ok) {
    throw new Error(
      `plugin_lib ${symbol} 调用失败 (code=${response.code}): ${
        response.error ?? "unknown"
      }`,
    );
  }

  const raw = response.result;
  if (!raw || (raw.code !== 200 && raw.code !== 0)) {
    throw new Error(
      `plugin_lib ${symbol} 失败 (${raw?.code}): ${raw?.msg ?? "unknown error"}`,
    );
  }

  return raw.data as T;
};
