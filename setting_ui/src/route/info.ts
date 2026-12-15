// src/route/info.ts
import { info_tpl } from "../templates.ts";
import {
  getCategories,
  getSettingsByCategory,
  getSettingItem,
  setSetting,
} from "../apis/setting.ts";
import type { SettingItem } from "../apis/setting.ts";
import { getChatModelOptions } from "../apis/plugin_lib.ts";
import {
  loadSiliconModelConfigs,
  showSiliconModelsDialog,
  SILICON_SETTING_KEY,
  type SiliconModelConfig,
} from "./silicon_models.ts";
import {
  CHAT_MODEL_SELECTION_KEY,
  loadChatModelSelection,
  showChatModelSelectionDialog,
} from "./chat_model_selection.ts";
import {
  tpl_dialog_alert,
  tpl_dialog_form,
} from "@funxdata/template/uicomps";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

// ============ 通用对话框 ============

async function showAlert(title: string, message: string): Promise<void> {
  const html = await TplToHtml.renderString(tpl_dialog_alert, {
    title,
    message,
  });
  const wrapper = document.createElement("div");
  wrapper.innerHTML = html;
  const dialogBox = wrapper.firstElementChild as HTMLElement;
  document.body.appendChild(dialogBox);
  return new Promise((resolve) => {
    const btn = dialogBox.querySelector(
      '[data-dialog-action="confirm"]',
    ) as HTMLButtonElement;
    btn.addEventListener("click", () => {
      dialogBox.remove();
      resolve();
    });
  });
}

async function showInputDialog(params: {
  title: string;
  inputs: Array<{
    id: string;
    label: string;
    value: string;
    type?: string;
    placeholder?: string;
  }>;
}): Promise<Record<string, string> | null> {
  const html = await TplToHtml.renderString(tpl_dialog_form, {
    title: params.title,
    fields: params.inputs.map((input) => ({
      name: input.id,
      label: input.label,
      type: input.type,
      placeholder: input.placeholder ?? `请输入 ${input.label}`,
      value: input.value,
    })),
  });
  const wrapper = document.createElement("div");
  wrapper.innerHTML = html;
  const dialogBox = wrapper.firstElementChild as HTMLElement;
  document.body.appendChild(dialogBox);

  const inputs = params.inputs.map((input) => {
    const el = dialogBox.querySelector(
      `[data-field="${input.id}"] input`,
    ) as HTMLInputElement;
    if (el) {
      el.removeAttribute("disabled");
      el.removeAttribute("readonly");
      el.style.pointerEvents = "auto";
    }
    return { id: input.id, element: el };
  });

  const confirmBtn = dialogBox.querySelector(
    '[data-dialog-action="confirm"]',
  ) as HTMLButtonElement;
  const cancelBtn = dialogBox.querySelector(
    '[data-dialog-action="cancel"]',
  ) as HTMLButtonElement;

  return new Promise((resolve) => {
    const close = (result: Record<string, string> | null) => {
      dialogBox.remove();
      resolve(result);
    };

    confirmBtn.addEventListener("click", () => {
      const values: Record<string, string> = {};
      inputs.forEach(({ id, element }) => {
        values[id] = element ? element.value : "";
      });
      close(values);
    });
    cancelBtn.addEventListener("click", () => close(null));
  });
}

// ============ 下拉选择对话框 ============

interface SelectOption {
  value: string;
  label: string;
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

/** 下拉选择对话框（与 tpl_dialog_form 相同的 vg-dialog 结构，控件换成 select）。 */
async function showSelectDialog(params: {
  title: string;
  label?: string;
  options: SelectOption[];
  value: string;
}): Promise<string | null> {
  const options = params.options.length > 0
    ? params.options
    : [{ value: "", label: "（无选项）" }];
  const wrapper = document.createElement("div");
  wrapper.innerHTML = `
    <section class="vg-dialog-box" data-dialog="select">
      <div class="vg-dialog" role="dialog" aria-modal="true">
        <div class="vg-dialog-header">${escapeHtml(params.title)}</div>
        <div class="vg-dialog-body">
          ${
    params.label
      ? `<label class="font-size-13 color-gray-700">${escapeHtml(params.label)}</label>`
      : ""
  }
          <div class="vg-input-group mb-16" data-field="value">
            <select class="vg-input" data-select-input>
              ${
    options.map((o) =>
      `<option value="${escapeHtml(o.value)}"${
        o.value === params.value ? " selected" : ""
      }>${escapeHtml(o.label)}</option>`
    ).join("")
  }
            </select>
          </div>
        </div>
        <div class="vg-dialog-footer">
          <button class="vg-btn btn-type-brand" type="button" data-dialog-action="confirm">确定</button>
          <button class="vg-btn" type="button" data-dialog-action="cancel">取消</button>
        </div>
      </div>
    </section>`;
  const dialogBox = wrapper.firstElementChild as HTMLElement;
  document.body.appendChild(dialogBox);
  const select = dialogBox.querySelector(
    "[data-select-input]",
  ) as HTMLSelectElement | null;
  const confirmBtn = dialogBox.querySelector(
    '[data-dialog-action="confirm"]',
  ) as HTMLButtonElement;
  const cancelBtn = dialogBox.querySelector(
    '[data-dialog-action="cancel"]',
  ) as HTMLButtonElement;

  return new Promise((resolve) => {
    const close = (result: string | null) => {
      dialogBox.remove();
      resolve(result);
    };
    confirmBtn.addEventListener("click", () =>
      close(select ? select.value : null));
    cancelBtn.addEventListener("click", () => close(null));
  });
}

// ============ URL 工具 ============

function getCategoryFromUrl(): string | null {
  const params = new URLSearchParams(location.search);
  return params.get("categories");
}

function setCategoryToUrl(category: string, replace = false) {
  const url = new URL(location.href);
  url.searchParams.set("categories", category);
  const method = replace ? "replaceState" : "pushState";
  history[method]({ categories: category }, "", url.toString());
}

// ============ 状态 ============

let currentCategory = "";

// ============ 渲染分类 tab ============

function bindCategoryTabs(
  categories: Awaited<ReturnType<typeof getCategories>>,
) {
  const tabEl = document.getElementById("setting_tab") as HTMLElement;
  if (!tabEl) {
    console.warn("[info] 找不到 #setting_tab");
    return categories;
  }

  if (categories.length === 0) {
    return categories;
  }

  const urlCat = getCategoryFromUrl();
  const validKeys = categories.map((c) => c.key);

  if (urlCat && validKeys.includes(urlCat)) {
    currentCategory = urlCat;
  } else if (!validKeys.includes(currentCategory)) {
    currentCategory = categories[0].key;
    setCategoryToUrl(currentCategory, true);
  }

  const syncActive = (active: string) => {
    tabEl.querySelectorAll<HTMLElement>("li[data-tab]").forEach((li) => {
      const isActive = li.dataset.tab === active;
      li.classList.toggle("select", isActive);
      li.querySelector("a")?.setAttribute("aria-selected", String(isActive));
      li.querySelector("button")?.setAttribute(
        "aria-selected",
        String(isActive),
      );
    });
  };

  syncActive(currentCategory);

  tabEl.onclick = async (e) => {
    const li = (e.target as HTMLElement).closest(
      "li[data-tab]",
    ) as HTMLElement | null;
    if (!li) return;

    if ((e.target as HTMLElement).closest("a")) {
      e.preventDefault();
    }

    const cat = li.dataset.tab!;
    if (cat === currentCategory) return;

    currentCategory = cat;
    setCategoryToUrl(cat);
    syncActive(cat);

    await renderCategoryContent(cat);
  };

  return categories;
}

// ============ 渲染分类内容 ============

/** 只读配置项：由系统/启动流程维护，不提供编辑按钮。 */
const READONLY_KEYS = new Set(["system_info"]);

/** 内部注册键：不在设置页展示。 */
const HIDDEN_KEYS = new Set(["ai_supplier_plugin_uuid"]);

/** 供应商代码 → 友好名称。 */
const SUPPLIER_LABELS: Record<string, string> = {
  deepseek: "DeepSeek",
  siliconflow_t2t: "硅基流动 (SiliconFlow)",
};

/** 内置供应商插件 uuid → 供应商代码（cloud_lib）。 */
const SUPPLIER_UUIDS: Record<string, string> = {
  "c39f6e4d-042a-4b3e-bc8d-2a7c3336736c": "deepseek",
  "c8b1acac-2b36-463b-84f7-c2170d31ab63": "siliconflow_t2t",
};

/** 当前分类渲染时缓存的硅基模型参数配置。 */
let siliconConfigsCache: SiliconModelConfig[] = [];

/** 当前分类渲染时缓存的对话页模型选择（按顺序的 option id）。 */
let chatModelSelectionCache: string[] = [];

/** 把描述中的 `name=uuid` 映射串替换为友好说明，不把 uuid 展示给用户。 */
function displayDescription(desc?: string): string {
  if (!desc) return "";
  if (/[0-9a-fA-F]{8}-[0-9a-fA-F-]{27}/.test(desc)) {
    return "选择用于 AI 对话的供应商 / 模型（选项与对话页模型选择一致）";
  }
  return desc;
}

/** ai_supplier 的值 → 显示名称（uuid / 代码 / siliconflow_t2t:<配置id>）。 */
function supplierLabel(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const colon = trimmed.indexOf(":");
  if (colon > 0) {
    const code = trimmed.slice(0, colon);
    const cfgId = trimmed.slice(colon + 1);
    const cfg = siliconConfigsCache.find((c) => c.id === cfgId);
    const base = SUPPLIER_LABELS[code] ?? code;
    return cfg ? `${base} · ${cfg.name || cfg.model}` : `${base} · ${cfgId}`;
  }
  const code = SUPPLIER_UUIDS[trimmed] ?? trimmed;
  return SUPPLIER_LABELS[code] ?? code;
}

/** 解析描述中的 `name=uuid` 供应商映射（兼容旧数据，如 `deepseek=c39f...；siliconflow_t2t=c8b1...`）。 */
function parseSupplierMap(description?: string): SelectOption[] {
  const result: SelectOption[] = [];
  if (!description) return result;
  for (
    const m of description.matchAll(
      /([A-Za-z0-9_+-]+)\s*=\s*([0-9a-fA-F-]{36})/g,
    )
  ) {
    result.push({ value: m[2], label: m[1] });
  }
  return result;
}

/** AI 对话供应商选项：对话页模型选择（plugin_lib）+ 供应商映射 + 已保存的硅基模型参数配置。 */
async function buildSupplierOptions(item: SettingItem): Promise<SelectOption[]> {
  const models = await getChatModelOptions();
  const options: SelectOption[] = models.map((m) => ({
    value: m.id,
    label: SUPPLIER_LABELS[SUPPLIER_UUIDS[m.id] ?? ""] ?? m.name,
  }));

  // 内置供应商映射（deepseek / siliconflow_t2t）
  for (const [uuid, code] of Object.entries(SUPPLIER_UUIDS)) {
    if (!options.some((o) => o.value === uuid)) {
      options.push({ value: uuid, label: SUPPLIER_LABELS[code] ?? code });
    }
  }
  // 描述中的 name=uuid 映射（兼容旧数据）
  for (const pair of parseSupplierMap(item.description)) {
    if (!options.some((o) => o.value === pair.value)) {
      options.push({
        value: pair.value,
        label: SUPPLIER_LABELS[pair.label] ?? pair.label,
      });
    }
  }
  // 硅基保存的模型参数配置：每条配置是一种模型选择
  for (const c of siliconConfigsCache) {
    options.push({
      value: `siliconflow_t2t:${c.id}`,
      label: `${SUPPLIER_LABELS.siliconflow_t2t} · ${c.name || c.model}`,
    });
  }
  const current = (item.value ?? "").trim();
  if (current && !options.some((o) => o.value === current)) {
    options.push({ value: current, label: supplierLabel(current) ?? current });
  }
  if (options.length === 0) {
    options.push({ value: "", label: "默认模型" });
  }
  return options;
}

/** 解析 enum 项描述的候选值（如 `zh-CN / en`、`error / warn / info / debug`）。 */
function parseEnumOptions(item: SettingItem): SelectOption[] {
  if (item.value_type !== "enum") return [];
  const desc = (item.description ?? "").trim();
  if (!desc) return [];
  const text = desc.replace(/^.*?(?:可选[：:]|options?\s*[:：])/i, "").trim();
  const parts = text.split(/\s*[\/|｜]\s*/).map((s) => s.trim()).filter(Boolean);
  if (parts.length < 2) return [];
  // 含中文说明或标点的描述不是纯选项列表
  if (parts.some((p) => /[\s，,。；;]/.test(p))) return [];
  return parts.map((p) => ({ value: p, label: p }));
}

const PLATFORM_LABELS: Record<string, string> = {
  windows: "Windows",
  macos: "macOS",
  linux: "Linux",
  unknown: "未知",
};

const LANGUAGE_LABELS: Record<string, string> = {
  "zh-CN": "简体中文 (zh-CN)",
  "zh-TW": "繁體中文 (zh-TW)",
  en: "English (en)",
  "en-US": "English (en-US)",
};

/** 把 system_info 的 JSON 值格式化为可读文本（平台 / 语言 / 时区）。 */
function formatSystemInfo(value: string): string | null {
  try {
    const data = JSON.parse(value) as {
      platform?: string;
      language?: string;
      timezone?: string;
    };
    const platform = data.platform
      ? (PLATFORM_LABELS[data.platform] ?? data.platform)
      : "未知";
    const language = data.language
      ? (LANGUAGE_LABELS[data.language] ?? data.language)
      : "未知";
    const timezone = data.timezone && data.timezone !== "unknown"
      ? data.timezone
      : "未知";
    return `平台：${platform} · 语言：${language} · 时区：${timezone}`;
  } catch {
    return null;
  }
}

/** 把存储值转换为可读展示文本（只用于渲染，不改变存储的原始 value）。 */
function formatSettingValue(item: SettingItem): string {
  if (item.key === "system_info" && item.value) {
    const text = formatSystemInfo(item.value);
    if (text) return text;
  }
  if (item.key === "ai_supplier") {
    return supplierLabel(item.value ?? "") ?? "默认模型";
  }
  if (item.key === SILICON_SETTING_KEY) {
    if (siliconConfigsCache.length === 0) {
      return "未配置（点击编辑新增模型参数）";
    }
    return `已保存 ${siliconConfigsCache.length} 个模型：${
      siliconConfigsCache.map((c) => c.name || c.model).join("、")
    }`;
  }
  if (item.key === CHAT_MODEL_SELECTION_KEY) {
    if (chatModelSelectionCache.length === 0) {
      return "未配置（对话页默认显示前 3 个模型）";
    }
    return chatModelSelectionCache.map((id) => {
      const colon = id.indexOf(":");
      const cfgId = colon > 0 ? id.slice(colon + 1) : id;
      const cfg = siliconConfigsCache.find((c) => c.id === cfgId);
      return cfg ? (cfg.name || cfg.model) : id;
    }).join(" → ");
  }
  if (item.value_type === "secret") {
    return item.value ? "已设置（****）" : "未设置";
  }
  if (
    (item.value_type === "json" || item.value_type === "array") && item.value
  ) {
    try {
      return JSON.stringify(JSON.parse(item.value));
    } catch {
      return item.value;
    }
  }
  return item.value ?? "";
}

async function renderCategoryContent(category: string) {
  const container = document.getElementById("setting_content") as HTMLElement;
  if (!container) {
    console.warn("[info] 找不到 #setting_content");
    return;
  }

  if (!category) {
    container.innerHTML = "";
    return;
  }

  const result = await getSettingsByCategory(category, 1, 100);
  console.log(`[info] 分类 ${category} 配置:`, result);

  // 基础（ai_supplier 下拉 / 对话页模型选择）与硅基配置需要读取已保存的模型参数
  if (category === "base" || category === "silicon_info") {
    siliconConfigsCache = await loadSiliconModelConfigs().catch(() => []);
  }
  if (category === "base") {
    chatModelSelectionCache = await loadChatModelSelection().catch(() => []);
  }

  const items: SettingItem[] = [...result.list];
  if (
    category === "silicon_info" &&
    !items.some((item) => item.key === SILICON_SETTING_KEY)
  ) {
    items.push({
      key: SILICON_SETTING_KEY,
      title: "模型参数",
      value: JSON.stringify(siliconConfigsCache),
      value_type: "json",
      category: "silicon_info",
      description:
        "为每个模型保存一套参数；保存后可在「基础 → AI 对话供应商」的模型选择中选择",
    });
  }
  if (
    category === "base" &&
    !items.some((item) => item.key === CHAT_MODEL_SELECTION_KEY)
  ) {
    items.push({
      key: CHAT_MODEL_SELECTION_KEY,
      title: "对话页模型选择",
      value: JSON.stringify(chatModelSelectionCache),
      value_type: "json",
      category: "base",
      description: "选择对话页模型下拉显示的模型（最多 3 个）并排序",
    });
  }

  container.innerHTML = await TplToHtml.renderString(info_tpl, {
    items: items
      .filter((item) => !HIDDEN_KEYS.has(item.key))
      .map((item) => ({
        ...item,
        description: displayDescription(item.description),
        value: formatSettingValue(item),
        button: READONLY_KEYS.has(item.key)
          ? undefined
          : { key: "edit", title: "编辑", size: "md" },
      })),
    empty: { title: "暂无配置项" },
  });

  bindEditButtons();
}

// ============ 编辑按钮 ============

function bindEditButtons() {
  const container = document.getElementById("setting_content") as HTMLElement;
  if (!container) return;

  container.onclick = async (e) => {
    const btn = (e.target as HTMLElement).closest(
      '[data-action="edit"]',
    ) as HTMLButtonElement | null;
    if (!btn) return;

    const itemEl = btn.closest(".tpl-setting-item") as HTMLElement | null;
    const key = itemEl?.getAttribute("data-key");
    if (!key) return;

    // 硅基模型参数：打开模型管理对话框（新增 / 覆盖 / 删除每个模型的参数）
    if (key === SILICON_SETTING_KEY) {
      await showSiliconModelsDialog();
      await renderCategoryContent(currentCategory);
      return;
    }

    // 对话页模型选择：选择最多 3 个模型并排序
    if (key === CHAT_MODEL_SELECTION_KEY) {
      await showChatModelSelectionDialog();
      await renderCategoryContent(currentCategory);
      return;
    }

    const item = await getSettingItem(key);
    if (!item) {
      await showAlert("错误", "配置项不存在");
      return;
    }

    const meta = {
      title: item.title,
      value_type: item.value_type,
      category: item.category,
      description: item.description,
    };

    // 密钥类：info_get 返回掩码（****），不预填；留空表示保持不变。
    if (item.value_type === "secret") {
      const result = await showInputDialog({
        title: `编辑 ${item.title || item.key}`,
        inputs: [{
          id: "value",
          label: item.title || item.key,
          value: "",
          type: "password",
          placeholder: "留空保持当前值不变",
        }],
      });
      if (!result) return;
      const newValue = (result.value ?? "").trim();
      if (!newValue) return;
      await setSetting(key, newValue, meta);
      await renderCategoryContent(currentCategory);
      return;
    }

    // AI 对话供应商：下拉选择（与对话页模型选择一致 + 供应商 uuid 映射）。
    if (key === "ai_supplier") {
      const options = await buildSupplierOptions(item);
      const selected = await showSelectDialog({
        title: `选择 ${item.title || item.key}`,
        label: item.description,
        options,
        value: (item.value ?? "").trim(),
      });
      if (selected === null) return;
      await setSetting(key, selected, meta);
      // chat_t2t 约定：切换 ai_supplier 时同步写入插件 uuid 注册键
      // 选择的是硅基模型参数配置（siliconflow_t2t:<id>）时写供应商插件 uuid
      const colon = selected.indexOf(":");
      const code = colon > 0 ? selected.slice(0, colon) : null;
      const pluginUuid = code
        ? Object.entries(SUPPLIER_UUIDS).find(([, c]) => c === code)?.[0] ?? ""
        : selected;
      if (pluginUuid) {
        await setSetting("ai_supplier_plugin_uuid", pluginUuid, {
          title: "AI 插件注册",
          value_type: "string",
          category: "base",
          description: "供其它方法注册使用；切换 ai_supplier 选项时写入对应插件的 uuid",
        }).catch(
          (error) => {
            console.warn("[info] 写入 ai_supplier_plugin_uuid 失败:", error);
          },
        );
      }
      await renderCategoryContent(currentCategory);
      return;
    }

    // 其它 enum 项：按描述中的候选值显示为下拉。
    const enumOptions = parseEnumOptions(item);
    if (enumOptions.length > 0) {
      const current = (item.value ?? "").trim();
      if (current && !enumOptions.some((o) => o.value === current)) {
        enumOptions.push({ value: current, label: current });
      }
      const selected = await showSelectDialog({
        title: `选择 ${item.title || item.key}`,
        label: item.description,
        options: enumOptions,
        value: current,
      });
      if (selected === null) return;
      await setSetting(key, selected, meta);
      await renderCategoryContent(currentCategory);
      return;
    }

    const result = await showInputDialog({
      title: `编辑 ${item.title || item.key}`,
      inputs: [
        { id: "value", label: item.title || item.key, value: item.value ?? "" },
      ],
    });

    if (!result) return;

    await setSetting(key, result.value, meta);

    await renderCategoryContent(currentCategory);
  };
}

// ============ 浏览器前进/后退 ============

// 路由重新进入时替换旧监听，避免叠加
// deno-lint-ignore no-explicit-any
const g = globalThis as any;
if (g.__settingInfoPopHandler) {
  globalThis.removeEventListener("popstate", g.__settingInfoPopHandler);
}
const onSettingInfoPop = async () => {
  const urlCat = getCategoryFromUrl();
  if (!urlCat || urlCat === currentCategory) return;

  const categories = await getCategories();
  if (!categories.some((c) => c.key === urlCat)) return;

  currentCategory = urlCat;

  const tabEl = document.getElementById("setting_tab");
  tabEl?.querySelectorAll<HTMLElement>("li[data-tab]").forEach((el) => {
    const active = el.dataset.tab === urlCat;
    el.classList.toggle("select", active);
    el.querySelector("a")?.setAttribute("aria-selected", String(active));
    el.querySelector("button")?.setAttribute("aria-selected", String(active));
  });

  await renderCategoryContent(urlCat);
};
g.__settingInfoPopHandler = onSettingInfoPop;
globalThis.addEventListener("popstate", onSettingInfoPop);

// ============ 页面入口 ============

export const info_init = async (
  preloaded?: Awaited<ReturnType<typeof getCategories>>,
) => {
  const categories = preloaded ?? (await getCategories());
  bindCategoryTabs(categories);
  if (categories.length > 0) {
    await renderCategoryContent(currentCategory);
  }
};
