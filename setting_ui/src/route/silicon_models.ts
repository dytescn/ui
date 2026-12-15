// src/route/silicon_models.ts
// 硅基（SiliconFlow）模型参数配置：每个模型保存一套参数（模型 hub），
// 保存后可在「基础 → AI 对话供应商」的模型选择中选择对应模型。
import { getSetting, setSetting } from "../apis/setting.ts";

/** 存储键：JSON 数组（SiliconModelConfig[]），保存在 setting 表。 */
export const SILICON_SETTING_KEY = "silicon_model_configs";

export interface SiliconModelConfig {
  id: string;
  name: string;
  model: string;
  max_tokens: number;
  temperature: number;
  top_p: number;
  topk: number;
  system_prompt: string;
}

/** 硅基常用模型（模型 hub 预设；也可以在对话框中手动输入其它模型 ID）。 */
export const SILICON_MODEL_PRESETS: string[] = [
  "deepseek-ai/DeepSeek-V3",
  "deepseek-ai/DeepSeek-R1",
  "Qwen/Qwen2.5-7B-Instruct",
  "Qwen/Qwen2.5-14B-Instruct",
  "Qwen/Qwen2.5-32B-Instruct",
  "Qwen/Qwen2.5-72B-Instruct",
  "Qwen/Qwen2.5-Coder-32B-Instruct",
  "THUDM/glm-4-9b-chat",
  "BAAI/bge-m3",
  "BAAI/bge-reranker-v2-m3",
];

function new_id(): string {
  return `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function escapeHtml(text: string): string {
  return text.replace(
    /[&<>"']/g,
    (ch) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[ch] as string,
  );
}

function normalize(raw: Record<string, unknown>): SiliconModelConfig {
  const model = String(raw.model ?? "").trim();
  const name = String(raw.name ?? "").trim() || model.split("/").pop() || model;
  return {
    id: String(raw.id ?? new_id()),
    name,
    model,
    max_tokens: Number(raw.max_tokens ?? 4096) || 4096,
    temperature: Number.isFinite(Number(raw.temperature))
      ? Number(raw.temperature)
      : 0.7,
    top_p: Number.isFinite(Number(raw.top_p)) ? Number(raw.top_p) : 0.7,
    topk: Number.isFinite(Number(raw.topk)) ? Number(raw.topk) : 40,
    system_prompt: String(raw.system_prompt ?? ""),
  };
}

/** 读取已保存的硅基模型参数配置。 */
export async function loadSiliconModelConfigs(): Promise<SiliconModelConfig[]> {
  try {
    const raw = await getSetting(SILICON_SETTING_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data
      .filter((x) =>
        x && typeof x === "object" && String((x as { model?: unknown }).model ?? "").trim()
      )
      .map((x) => normalize(x as Record<string, unknown>));
  } catch {
    return [];
  }
}

/** 保存硅基模型参数配置。 */
export async function saveSiliconModelConfigs(
  list: SiliconModelConfig[],
): Promise<void> {
  await setSetting(SILICON_SETTING_KEY, JSON.stringify(list), {
    title: "模型参数",
    value_type: "json",
    category: "silicon_info",
    description: "为每个模型保存一套参数；保存后可在「基础 → AI 对话供应商」的模型选择中选择",
  });
}

/** 打开「硅基模型参数」管理对话框：新增 / 覆盖 / 删除每个模型的参数配置。 */
export async function showSiliconModelsDialog(): Promise<void> {
  let configs = await loadSiliconModelConfigs();

  const wrapper = document.createElement("div");
  wrapper.innerHTML = `
    <section class="vg-dialog-box" data-dialog="silicon-models">
      <div class="vg-dialog" role="dialog" aria-modal="true" style="max-width:560px">
        <div class="vg-dialog-header">硅基模型参数</div>
        <div class="vg-dialog-body">
          <p class="font-size-13 color-gray-700 line-height-lg mb-12">为每个模型保存一套参数；保存后会在「基础 → AI 对话供应商」的模型选择中新增一项。</p>
          <div data-config-list class="mb-16"></div>
          <div class="vg-input-group mb-12" data-field="model">
            <label class="font-size-13 color-gray-700">模型 ID（可从列表选择或手动输入）</label>
            <input class="vg-input" name="model" list="silicon-model-presets" placeholder="例如 Qwen/Qwen2.5-7B-Instruct" autocomplete="off">
          </div>
          <datalist id="silicon-model-presets">
            ${SILICON_MODEL_PRESETS.map((m) => `<option value="${escapeHtml(m)}"></option>`).join("")}
          </datalist>
          <div class="vg-input-group mb-12" data-field="name">
            <label class="font-size-13 color-gray-700">显示名称（可选，默认取模型名）</label>
            <input class="vg-input" name="name" placeholder="例如 Qwen2.5-7B" autocomplete="off">
          </div>
          <div class="flex gap-12 mb-12">
            <div class="vg-input-group" data-field="max_tokens">
              <label class="font-size-13 color-gray-700">最大 Tokens</label>
              <input class="vg-input" name="max_tokens" type="number" value="4096">
            </div>
            <div class="vg-input-group" data-field="temperature">
              <label class="font-size-13 color-gray-700">温度</label>
              <input class="vg-input" name="temperature" type="number" step="0.1" value="0.7">
            </div>
            <div class="vg-input-group" data-field="top_p">
              <label class="font-size-13 color-gray-700">TopP</label>
              <input class="vg-input" name="top_p" type="number" step="0.1" value="0.7">
            </div>
            <div class="vg-input-group" data-field="topk">
              <label class="font-size-13 color-gray-700">TopK</label>
              <input class="vg-input" name="topk" type="number" value="40">
            </div>
          </div>
          <div class="vg-input-group mb-12" data-field="system_prompt">
            <label class="font-size-13 color-gray-700">System 提示词</label>
            <input class="vg-input" name="system_prompt" value="你是一个乐于助人的中文 AI 助手。" autocomplete="off">
          </div>
        </div>
        <div class="vg-dialog-footer">
          <button class="vg-btn btn-type-brand" type="button" data-dialog-action="save">保存模型参数</button>
          <button class="vg-btn" type="button" data-dialog-action="close">关闭</button>
        </div>
      </div>
    </section>`;
  const box = wrapper.firstElementChild as HTMLElement;
  document.body.appendChild(box);

  const listEl = box.querySelector("[data-config-list]") as HTMLElement;
  const field = (name: string) =>
    box.querySelector(`[name="${name}"]`) as HTMLInputElement;

  const renderList = () => {
    if (configs.length === 0) {
      listEl.innerHTML = `<p class="font-size-13 color-gray-500">还没有保存的模型参数。</p>`;
      return;
    }
    listEl.innerHTML = configs.map((c) => `
      <div class="flex items-center justify-between border rounded-md p-2 mb-8" data-config-id="${escapeHtml(c.id)}">
        <div class="min-w-0">
          <p class="tpl-setting-title">${escapeHtml(c.name || c.model)}</p>
          <p class="tpl-setting-desc">${escapeHtml(c.model)} · 温度 ${c.temperature} · TopP ${c.top_p} · TopK ${c.topk} · Tokens ${c.max_tokens}</p>
        </div>
        <button class="vg-btn btn-size-sm" type="button" data-action="delete-model" data-id="${escapeHtml(c.id)}">删除</button>
      </div>`).join("");
  };
  renderList();

  const save = async () => {
    const model = field("model").value.trim();
    if (!model) {
      field("model").focus();
      return;
    }
    const name = field("name").value.trim() || model.split("/").pop() || model;
    const item: SiliconModelConfig = {
      id: "",
      name,
      model,
      max_tokens: Number(field("max_tokens").value) || 4096,
      temperature: Number(field("temperature").value),
      top_p: Number(field("top_p").value),
      topk: Number(field("topk").value),
      system_prompt: field("system_prompt").value.trim(),
    };
    const existing = configs.findIndex((c) => c.model === model);
    if (existing >= 0) {
      item.id = configs[existing].id;
      configs[existing] = item;
    } else {
      item.id = new_id();
      configs.push(item);
    }
    await saveSiliconModelConfigs(configs);
    renderList();
    field("model").value = "";
    field("name").value = "";
  };

  box.addEventListener("click", async (e) => {
    const target = e.target as HTMLElement;
    const del = target.closest('[data-action="delete-model"]') as HTMLElement | null;
    if (del) {
      const id = del.getAttribute("data-id");
      configs = configs.filter((c) => c.id !== id);
      await saveSiliconModelConfigs(configs);
      renderList();
      return;
    }
    if (target.closest('[data-dialog-action="save"]')) {
      await save();
      return;
    }
    if (target.closest('[data-dialog-action="close"]')) {
      box.remove();
    }
  });
}
