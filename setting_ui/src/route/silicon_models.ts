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
  /** 推理模型开关（enable_thinking，适用于大多数推理模型）。 */
  enable_thinking?: boolean;
  /** 思维链最大 token 数（thinking_budget，128 ~ 32768）。 */
  thinking_budget?: number;
}

/**
 * 硅基常用模型预设（模型 hub；也可以手动输入其它模型 ID）。
 * 模型 ID 形如 `<组织>/<模型名>`，`Pro/` 前缀为 Pro 版模型；完整列表见模型广场。
 */
export const SILICON_MODEL_PRESETS: string[] = [
  "deepseek-ai/DeepSeek-V4-Flash",
  "Pro/deepseek-ai/DeepSeek-R1",
  "Pro/deepseek-ai/DeepSeek-V3.2",
  "deepseek-ai/DeepSeek-R1",
  "deepseek-ai/DeepSeek-V3",
  "Pro/zai-org/GLM-5.2",
  "moonshotai/Kimi-K2.7-Code",
  "Qwen/Qwen3-8B",
  "Qwen/Qwen2.5-7B-Instruct",
  "Qwen/Qwen2.5-14B-Instruct",
  "Qwen/Qwen2.5-32B-Instruct",
  "Qwen/Qwen2.5-72B-Instruct",
  "Qwen/Qwen2.5-Coder-32B-Instruct",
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
  const budget = Number(raw.thinking_budget);
  return {
    id: String(raw.id ?? new_id()),
    name,
    model,
    max_tokens: Number(raw.max_tokens ?? 4096) || 4096,
    temperature: Number.isFinite(Number(raw.temperature))
      ? Number(raw.temperature)
      : 0.7,
    top_p: Number.isFinite(Number(raw.top_p)) ? Number(raw.top_p) : 0.7,
    topk: Number.isFinite(Number(raw.topk)) ? Number(raw.topk) : 50,
    system_prompt: String(raw.system_prompt ?? ""),
    enable_thinking: Boolean(raw.enable_thinking),
    thinking_budget: Number.isFinite(budget) && budget > 0 ? budget : 1024,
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
          <div class="border rounded-md p-2 mb-12 font-size-13 color-gray-600 line-height-lg">
            <p>模型 ID 形如 <b>&lt;组织&gt;/&lt;模型名&gt;</b>（如 <code>deepseek-ai/DeepSeek-V4-Flash</code>），<code>Pro/</code> 前缀为 Pro 版模型；完整可用列表见模型广场 <code>cloud.siliconflow.cn/models?types=chat</code>。</p>
            <p>参数范围：温度 0 ~ 2（默认 0.7）；TopP 0 ~ 1（默认 0.7）；TopK 1 ~ 100（默认 50）；最大 Tokens 不含思维链，建议预留约 10k 上下文缓冲。温度与 TopP 建议只调整其一。</p>
            <p>推理模型可开启「推理模式」并设置思维链预算（128 ~ 32768，默认 1024）。</p>
          </div>
          <div data-config-list class="mb-16"></div>
          <div class="vg-input-group mb-12" data-field="model">
            <label class="font-size-13 color-gray-700">模型 ID（可从列表选择或手动输入，如 deepseek-ai/DeepSeek-V4-Flash）</label>
            <input class="vg-input" name="model" list="silicon-model-presets" placeholder="例如 deepseek-ai/DeepSeek-V4-Flash" autocomplete="off">
          </div>
          <datalist id="silicon-model-presets">
            ${SILICON_MODEL_PRESETS.map((m) => `<option value="${escapeHtml(m)}"></option>`).join("")}
          </datalist>
          <div class="vg-input-group mb-12" data-field="name">
            <label class="font-size-13 color-gray-700">显示名称（可选，默认取模型名）</label>
            <input class="vg-input" name="name" placeholder="例如 DeepSeek-V4-Flash" autocomplete="off">
          </div>
          <div class="flex gap-12 mb-12">
            <div class="vg-input-group" data-field="max_tokens">
              <label class="font-size-13 color-gray-700" title="最大生成 token（不含思维链），建议预留约 10k 上下文缓冲">最大 Tokens</label>
              <input class="vg-input" name="max_tokens" type="number" min="1" value="4096">
            </div>
            <div class="vg-input-group" data-field="temperature">
              <label class="font-size-13 color-gray-700" title="0 ~ 2，默认 0.7；与 TopP 建议只调整其一">温度 (0~2)</label>
              <input class="vg-input" name="temperature" type="number" min="0" max="2" step="0.1" value="0.7">
            </div>
            <div class="vg-input-group" data-field="top_p">
              <label class="font-size-13 color-gray-700" title="0 ~ 1，默认 0.7；与温度建议只调整其一">TopP (0~1)</label>
              <input class="vg-input" name="top_p" type="number" min="0" max="1" step="0.05" value="0.7">
            </div>
            <div class="vg-input-group" data-field="topk">
              <label class="font-size-13 color-gray-700" title="1 ~ 100，默认 50">TopK (1~100)</label>
              <input class="vg-input" name="topk" type="number" min="1" max="100" value="50">
            </div>
          </div>
          <div class="flex items-center gap-12 mb-12">
            <label class="font-size-13 color-gray-700 flex items-center gap-2">
              <input type="checkbox" name="enable_thinking"> 开启推理模式（enable_thinking，适用于大多数推理模型）
            </label>
            <div class="vg-input-group" data-field="thinking_budget">
              <label class="font-size-13 color-gray-700" title="思维链最大 token 数，128 ~ 32768">思维链预算</label>
              <input class="vg-input" name="thinking_budget" type="number" min="128" max="32768" value="1024">
            </div>
          </div>
          <div class="vg-input-group mb-12" data-field="system_prompt">
            <label class="font-size-13 color-gray-700">System 提示词（DeepSeek-R1 建议把指令写进用户消息，不依赖系统提示）</label>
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
  const checkbox = (name: string) =>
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
          <p class="tpl-setting-desc">${escapeHtml(c.model)} · 温度 ${c.temperature} · TopP ${c.top_p} · TopK ${c.topk} · Tokens ${c.max_tokens}${
      c.enable_thinking ? ` · 推理(预算 ${c.thinking_budget ?? 1024})` : ""
    }</p>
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
    const budget = Number(field("thinking_budget").value);
    const item: SiliconModelConfig = {
      id: "",
      name,
      model,
      max_tokens: Number(field("max_tokens").value) || 4096,
      temperature: Number(field("temperature").value),
      top_p: Number(field("top_p").value),
      topk: Number(field("topk").value) || 50,
      system_prompt: field("system_prompt").value.trim(),
      enable_thinking: checkbox("enable_thinking").checked,
      thinking_budget: Number.isFinite(budget) && budget > 0 ? budget : 1024,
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
    checkbox("enable_thinking").checked = false;
    field("thinking_budget").value = "1024";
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
