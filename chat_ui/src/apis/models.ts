// 模型 / 聊天插件选项：从 plugin_lib 的插件表读取，失败时回退到默认模型。
import { callLibrary } from "./chatllm.ts";

export interface ModelOption {
  id: string;
  name: string;
  meta?: string;
}

const DEFAULT_MODELS: ModelOption[] = [
  { id: "", name: "默认模型", meta: "" },
];

export const getModelOptions = async (): Promise<ModelOption[]> => {
  try {
    const data = await callLibrary<{ list?: Array<Record<string, unknown>> }>(
      "plugin_lib",
      "get_plugins",
      { page: 1, page_size: 100 },
    );
    const list = Array.isArray(data?.list) ? data.list : [];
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
  } catch {
    return DEFAULT_MODELS;
  }
};
