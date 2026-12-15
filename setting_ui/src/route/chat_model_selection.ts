// src/route/chat_model_selection.ts
// 对话页模型选择：从已保存的硅基模型参数中选择最多 3 个并排序（setting.chat_model_selection）。
import { getSetting, setSetting } from "../apis/setting.ts";
import { loadSiliconModelConfigs } from "./silicon_models.ts";

/** 存储键：JSON 字符串数组（模型 option id，按显示顺序）。 */
export const CHAT_MODEL_SELECTION_KEY = "chat_model_selection";
/** 对话页模型下拉最多显示的选项数。 */
export const CHAT_MODEL_SELECTION_MAX = 3;

const SILICON_CODE = "siliconflow_t2t";

export interface SelectableModel {
  id: string;
  label: string;
  model: string;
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

/** 读取已配置的对话页模型选择（按顺序，最多 3 个 id）。 */
export async function loadChatModelSelection(): Promise<string[]> {
  try {
    const raw = await getSetting(CHAT_MODEL_SELECTION_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data
      .filter((x) => typeof x === "string" && x.trim())
      .map((x) => String(x).trim())
      .slice(0, CHAT_MODEL_SELECTION_MAX);
  } catch {
    return [];
  }
}

/** 保存对话页模型选择。 */
export async function saveChatModelSelection(ids: string[]): Promise<void> {
  const list = ids.filter(Boolean).slice(0, CHAT_MODEL_SELECTION_MAX);
  await setSetting(CHAT_MODEL_SELECTION_KEY, JSON.stringify(list), {
    title: "对话页模型选择",
    value_type: "json",
    category: "base",
    description: "选择对话页模型下拉显示的模型（最多 3 个）并排序；未配置时默认显示前 3 个模型",
  });
}

/** 可选模型列表：来自硅基模型参数配置（与对话页选项 id 一致：siliconflow_t2t:<配置id>）。 */
export async function listSelectableModels(): Promise<SelectableModel[]> {
  const configs = await loadSiliconModelConfigs();
  return configs.map((c) => ({
    id: `${SILICON_CODE}:${c.id}`,
    label: c.name || c.model.split("/").pop() || c.model,
    model: c.model,
  }));
}

/** 打开「对话页模型选择」管理对话框：加入 / 移除（最多 3 个）与上移 / 下移排序。 */
export async function showChatModelSelectionDialog(): Promise<void> {
  const candidates = await listSelectableModels();
  let selected = (await loadChatModelSelection()).filter((id) =>
    candidates.some((c) => c.id === id)
  );

  const wrapper = document.createElement("div");
  wrapper.innerHTML = `
    <section class="vg-dialog-box" data-dialog="chat-model-selection">
      <div class="vg-dialog" role="dialog" aria-modal="true" style="max-width:520px">
        <div class="vg-dialog-header">对话页模型选择</div>
        <div class="vg-dialog-body">
          <p class="font-size-13 color-gray-700 line-height-lg mb-12">选择对话页「模型」下拉显示的模型（最多 ${CHAT_MODEL_SELECTION_MAX} 个），并按顺序显示；未配置时默认显示前 ${CHAT_MODEL_SELECTION_MAX} 个模型。</p>
          <p class="font-size-13 color-gray-700 mb-4">已选（按顺序）</p>
          <div data-selected-list class="mb-16"></div>
          <p class="font-size-13 color-gray-700 mb-4">可选模型</p>
          <div data-candidate-list></div>
        </div>
        <div class="vg-dialog-footer">
          <button class="vg-btn" type="button" data-dialog-action="close">关闭</button>
        </div>
      </div>
    </section>`;
  const box = wrapper.firstElementChild as HTMLElement;
  document.body.appendChild(box);

  const selectedEl = box.querySelector("[data-selected-list]") as HTMLElement;
  const candidatesEl = box.querySelector("[data-candidate-list]") as HTMLElement;

  const render = () => {
    if (selected.length === 0) {
      selectedEl.innerHTML =
        `<p class="font-size-13 color-gray-500">未选择（对话页默认显示前 ${CHAT_MODEL_SELECTION_MAX} 个模型）。</p>`;
    } else {
      selectedEl.innerHTML = selected.map((id, idx) => {
        const c = candidates.find((x) => x.id === id);
        return `
        <div class="flex items-center justify-between border rounded-md p-2 mb-8">
          <div class="min-w-0">
            <p class="tpl-setting-title">#${idx + 1} ${escapeHtml(c?.label ?? id)}</p>
            <p class="tpl-setting-desc">${escapeHtml(c?.model ?? "")}</p>
          </div>
          <div class="flex items-center gap-4">
            <button class="vg-btn btn-size-sm" type="button" data-op="up" data-id="${escapeHtml(id)}"${idx === 0 ? " disabled" : ""}>上移</button>
            <button class="vg-btn btn-size-sm" type="button" data-op="down" data-id="${escapeHtml(id)}"${idx === selected.length - 1 ? " disabled" : ""}>下移</button>
            <button class="vg-btn btn-size-sm" type="button" data-op="remove" data-id="${escapeHtml(id)}">移除</button>
          </div>
        </div>`;
      }).join("");
    }

    const rest = candidates.filter((c) => !selected.includes(c.id));
    if (rest.length === 0) {
      candidatesEl.innerHTML =
        `<p class="font-size-13 color-gray-500">没有更多可选模型（可在「硅基配置 → 模型参数」新增）。</p>`;
    } else {
      candidatesEl.innerHTML = rest.map((c) => `
        <div class="flex items-center justify-between border rounded-md p-2 mb-8">
          <div class="min-w-0">
            <p class="tpl-setting-title">${escapeHtml(c.label)}</p>
            <p class="tpl-setting-desc">${escapeHtml(c.model)}</p>
          </div>
          <button class="vg-btn btn-size-sm" type="button" data-op="add" data-id="${escapeHtml(c.id)}"${
        selected.length >= CHAT_MODEL_SELECTION_MAX ? " disabled" : ""
      }>加入</button>
        </div>`).join("");
    }
  };
  render();

  box.addEventListener("click", async (e) => {
    const target = e.target as HTMLElement;
    if (target.closest('[data-dialog-action="close"]')) {
      box.remove();
      return;
    }
    const btn = target.closest("[data-op]") as HTMLButtonElement | null;
    if (!btn || btn.disabled) return;
    const op = btn.getAttribute("data-op");
    const id = btn.getAttribute("data-id") || "";
    if (op === "add") {
      if (
        selected.length < CHAT_MODEL_SELECTION_MAX && id &&
        !selected.includes(id)
      ) {
        selected.push(id);
      }
    } else if (op === "remove") {
      selected = selected.filter((x) => x !== id);
    } else if (op === "up" || op === "down") {
      const idx = selected.indexOf(id);
      const swap = op === "up" ? idx - 1 : idx + 1;
      if (idx >= 0 && swap >= 0 && swap < selected.length) {
        [selected[idx], selected[swap]] = [selected[swap], selected[idx]];
      }
    }
    await saveChatModelSelection(selected);
    render();
  });
}
