// src/route/info.ts
import { info_tpl } from "../templates.ts";
import {
  getCategories,
  getSettingsByCategory,
  getSettingItem,
  setSetting,
} from "../apis/setting.ts";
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
  inputs: Array<{ id: string; label: string; value: string }>;
}): Promise<Record<string, string> | null> {
  const html = await TplToHtml.renderString(tpl_dialog_form, {
    title: params.title,
    fields: params.inputs.map((input) => ({
      name: input.id,
      label: input.label,
      placeholder: `请输入 ${input.label}`,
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

  container.innerHTML = await TplToHtml.renderString(info_tpl, {
    items: result.list.map((item) => ({
      ...item,
      button: { key: "edit", title: "编辑", size: "md" },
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
    const item = await getSettingItem(key);
    if (!item) {
      await showAlert("错误", "配置项不存在");
      return;
    }

    const result = await showInputDialog({
      title: `编辑 ${item.title || item.key}`,
      inputs: [
        { id: "value", label: item.title || item.key, value: item.value ?? "" },
      ],
    });

    if (!result) return;

    await setSetting(key, result.value, {
      title: item.title,
      value_type: item.value_type,
      category: item.category,
      description: item.description,
    });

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
