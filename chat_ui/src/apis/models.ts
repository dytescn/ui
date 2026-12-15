// 模型 / 聊天插件选项：plugin_lib 插件表 + setting 中的硅基模型参数（silicon_model_configs）。
// 与设置页「基础 → AI 对话供应商」的下拉保持一致（同一批模型、同一 id 规则）。
import { callLibrary } from "./chatllm.ts";

export interface ModelOption {
  id: string;
  name: string;
  meta?: string;
}

const DEFAULT_MODELS: ModelOption[] = [
  { id: "", name: "默认模型", meta: "" },
];

const INFO_URL = "/info_lib";
const SILICON_SUPPLIER_CODE = "siliconflow_t2t";
const SILICON_SUPPLIER_UUID = "c8b1acac-2b36-463b-84f7-c2170d31ab63";
const SUPPLIER_LABELS: Record<string, string> = {
  deepseek: "DeepSeek",
  siliconflow_t2t: "硅基流动 (SiliconFlow)",
};

interface InfoError extends Error {
  code?: number;
}

async function infoCall<T = unknown>(
  symbol: string,
  body: Record<string, unknown>,
): Promise<T> {
  const response = await fetch(INFO_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/libary",
      "FFI-Symbol": symbol,
    },
    body: JSON.stringify(body),
  });
  const payload = await response.json();
  if (!response.ok || payload.code !== 200) {
    const error = new Error(
      payload?.msg ?? `info_lib ${symbol} failed: ${response.status}`,
    ) as InfoError;
    error.code = payload?.code ?? response.status;
    throw error;
  }
  return payload.data as T;
}

export interface SiliconModelConfig {
  id: string;
  name?: string;
  model: string;
}

/** 读取设置中保存的硅基模型参数（silicon_model_configs）。 */
export async function getSiliconModelConfigs(): Promise<SiliconModelConfig[]> {
  try {
    const data = await infoCall<{ value?: string }>("info_get", {
      key: "silicon_model_configs",
    });
    const raw = data?.value ?? "";
    if (!raw) return [];
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list.filter((x) =>
      x && typeof x === "object" && String(x.model ?? "").trim()
    ) as SiliconModelConfig[];
  } catch {
    return [];
  }
}

/** 对话页模型下拉最多显示的选项数。 */
const CHAT_MODEL_SELECTION_MAX = 3;

/** 读取设置中的「对话页模型选择」（按顺序的 option id 列表，最多 3 个）。 */
export async function getChatModelSelection(): Promise<string[]> {
  try {
    const data = await infoCall<{ value?: string }>("info_get", {
      key: "chat_model_selection",
    });
    const raw = data?.value ?? "";
    if (!raw) return [];
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list
      .filter((x) => typeof x === "string" && x.trim())
      .map((x) => String(x).trim())
      .slice(0, CHAT_MODEL_SELECTION_MAX);
  } catch {
    return [];
  }
}

/** 读取设置中当前选择的模型（ai_supplier，可能是 siliconflow_t2t:<配置 id>）。 */
export async function getPreferredModelId(): Promise<string> {
  try {
    const data = await infoCall<{ value?: string }>("info_get", {
      key: "ai_supplier",
    });
    return String(data?.value ?? "").trim();
  } catch {
    return "";
  }
}

/** 对话页选择模型时同步写回设置 ai_supplier（保持与基础配置的模型选择一致）。 */
export async function syncSelectedModel(modelId: string): Promise<void> {
  if (!modelId) return;
  try {
    await infoCall("info_update", { key: "ai_supplier", value: modelId });
    const pluginUuid = modelId.startsWith(`${SILICON_SUPPLIER_CODE}:`)
      ? SILICON_SUPPLIER_UUID
      : modelId;
    await infoCall("info_update", {
      key: "ai_supplier_plugin_uuid",
      value: pluginUuid,
    });
  } catch (error) {
    console.warn("[models] 同步所选模型到设置失败:", error);
  }
}

export const getModelOptions = async (): Promise<ModelOption[]> => {
  const options: ModelOption[] = [];

  // 1) plugin_lib 中的模型插件（原有逻辑）
  try {
    const data = await callLibrary<{ list?: Array<Record<string, unknown>> }>(
      "plugin_lib",
      "get_plugins",
      { page: 1, page_size: 100 },
    );
    const list = Array.isArray(data?.list) ? data.list : [];
    for (const p of list) {
      const t = String(p.plugins_type ?? "").trim().toLowerCase();
      const isModel = t === "模型" || t === "model" || t === "chat_model" ||
        t === "chat_plugins" || t.includes("模型") || t.includes("model");
      if (!isModel) continue;
      const id = String(p.uuid ?? p.name ?? "");
      if (!id) continue;
      options.push({
        id,
        name: String(p.name ?? "未命名模型"),
        meta: p.version ? String(p.version) : (p.desc ? String(p.desc) : ""),
      });
    }
  } catch {
    // plugin_lib 不可用时忽略，继续读取设置中的硅基模型
  }

  // 2) 设置中的硅基模型参数（silicon_model_configs）：与设置页「基础 → AI 对话供应商」一致
  const configs = await getSiliconModelConfigs();
  for (const c of configs) {
    const model = String(c.model ?? "").trim();
    const name = String(c.name ?? "").trim() || model.split("/").pop() || "硅基模型";
    options.push({
      id: `${SILICON_SUPPLIER_CODE}:${c.id}`,
      name: `${SUPPLIER_LABELS[SILICON_SUPPLIER_CODE]} · ${name}`,
      meta: model,
    });
  }

  // 3) 按设置「对话页模型选择」排序并限制最多 3 个；未配置时取前 3 个
  const selection = await getChatModelSelection();
  const ordered: ModelOption[] = [];
  for (const id of selection) {
    const found = options.find((o) => o.id === id);
    if (found && !ordered.some((o) => o.id === id)) ordered.push(found);
    if (ordered.length >= CHAT_MODEL_SELECTION_MAX) break;
  }
  if (ordered.length > 0) return ordered;
  if (options.length > 0) return options.slice(0, CHAT_MODEL_SELECTION_MAX);
  return DEFAULT_MODELS;
};
