// src/apis/plugin_lib.ts
// 与对话页（chat_ui/src/apis/models.ts）一致的模型/聊天插件列表：
// 通过 webdx 的 DxSocket 走 cyctron /soket 调用 plugin_lib.get_plugins。
import { DxSocket } from "@funxdata/webdx/dxsoket";

const SOCKET_URL = (() => {
  const loc = globalThis.location;
  if (!loc) return "ws://127.0.0.1:44944/soket";
  const proto = loc.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${loc.host}/soket`;
})();

const socket = new DxSocket(SOCKET_URL, {
  maxReconnectAttempts: 10,
  reconnectDelay: 1000,
  reconnectJitter: 0.2,
  connectTimeout: 10000,
});

export interface ModelOption {
  id: string;
  name: string;
  meta?: string;
}

const DEFAULT_MODELS: ModelOption[] = [
  { id: "", name: "默认模型", meta: "" },
];

/** 对话页模型下拉的选项列表（保持与 chat_ui 的 getModelOptions 相同过滤条件）。 */
export async function getChatModelOptions(): Promise<ModelOption[]> {
  try {
    const response = await socket.call<
      { code: number; data: { list?: Array<Record<string, unknown>> }; msg: string }
    >(
      "plugin_lib",
      "get_plugins",
      { page: 1, page_size: 100 },
      { timeoutMs: 15000 },
    );
    if (!response.ok) {
      console.warn(
        "[plugin_lib] get_plugins 调用失败:",
        response.error ?? response.code,
      );
      return DEFAULT_MODELS;
    }
    const result = response.result;
    if (!result || (result.code !== 200 && result.code !== 0)) {
      console.warn("[plugin_lib] get_plugins 失败:", result?.code, result?.msg);
      return DEFAULT_MODELS;
    }
    const list = Array.isArray(result.data?.list) ? result.data.list : [];
    const models = list
      .filter((p) => {
        const t = String(p.plugins_type ?? "").trim().toLowerCase();
        return (
          t === "模型" ||
          t === "model" ||
          t === "chat_model" ||
          t === "chat_plugins" ||
          t.includes("模型") ||
          t.includes("model")
        );
      })
      .map((p) => ({
        id: String(p.uuid ?? p.name ?? ""),
        name: String(p.name ?? "未命名模型"),
        meta: p.version ? String(p.version) : (p.desc ? String(p.desc) : ""),
      }))
      .filter((m) => m.id);
    return models.length > 0 ? models : DEFAULT_MODELS;
  } catch (error) {
    console.warn("[plugin_lib] 获取模型插件失败:", error);
    return DEFAULT_MODELS;
  }
}
