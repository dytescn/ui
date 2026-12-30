import { registerTemplates } from "../templates.ts";
import { material_tpl } from "@funxdata/template/uitpl";
import { tpl_search, tpl_vg_tabs } from "@funxdata/template/uicomps";
import type { Tpl } from "@funxdata/pages/tplstype";
import { openCreatePluginDrawer } from "./create_plugin.ts";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

const TABS: Array<{ key: string; title: string }> = [
  { key: "plugins", title: "插件" },
  { key: "system", title: "系统软件" },
  { key: "design", title: "设计软件" },
];

const SEARCH_PLACEHOLDERS: Record<string, string> = {
  plugins: "搜索插件",
  system: "搜索系统软件",
  design: "搜索设计软件",
};

let currentKind = "plugins";

const emitFilterChange = (detail: { kind?: string; keyword?: string; refresh?: boolean }) => {
  globalThis.dispatchEvent(
    new CustomEvent("plugin-filter-change", { detail }),
  );
};

/** 根据当前页签切换工具条按钮与搜索框显隐 / 占位文案。 */
const updateToolbar = () => {
  const addBtn = document.getElementById("plugin-add-btn");
  if (addBtn) addBtn.style.display = currentKind === "plugins" ? "" : "none";
  const categorySlot = document.getElementById("plugin-category-slot");
  if (categorySlot) categorySlot.style.display = currentKind === "plugins" ? "" : "none";
  const searchWrap = document.getElementById("plugin-search-wrap");
  const search = document.getElementById("plugin-search") as
    | HTMLInputElement
    | null;
  const placeholder = SEARCH_PLACEHOLDERS[currentKind] ?? "";
  if (searchWrap) searchWrap.style.display = placeholder ? "" : "none";
  if (search) search.placeholder = placeholder || "搜索";
};

/** 绑定顶部工具栏：tabs 页签切换、刷新、添加插件、搜索框。 */
const bind_toolbar = () => {
  const tabs = document.getElementById("kind-tabs");
  if (tabs) {
    const items = Array.from(tabs.querySelectorAll<HTMLElement>("li[data-tab]"));
    for (const li of items) {
      li.addEventListener("click", () => {
        currentKind = li.dataset.tab || "plugins";
        for (const item of items) {
          const active = item === li;
          item.classList.toggle("select", active);
          item.querySelector("button")?.setAttribute("aria-selected", String(active));
        }
        updateToolbar();
        const search = document.getElementById("plugin-search") as
          | HTMLInputElement
          | null;
        if (search) search.value = "";
        emitFilterChange({ kind: currentKind, keyword: "" });
      });
    }
  }
  const search = document.getElementById("plugin-search") as
    | HTMLInputElement
    | null;
  search?.addEventListener("input", () => {
    emitFilterChange({ keyword: search.value });
  });
  const addBtn = document.getElementById("plugin-add-btn");
  addBtn?.addEventListener("click", async () => {
    addBtn.classList.add("disabled");
    try {
      const createdName = await openCreatePluginDrawer();
      if (createdName !== null) {
        emitFilterChange({ kind: currentKind, keyword: search?.value ?? "" });
      }
    } finally {
      addBtn.classList.remove("disabled");
    }
  });
  const refreshBtn = document.getElementById("plugin-refresh-btn");
  refreshBtn?.addEventListener("click", () => {
    if (refreshBtn.classList.contains("is-refreshing")) return;
    refreshBtn.classList.add("is-refreshing");
    emitFilterChange({ kind: currentKind, keyword: search?.value ?? "", refresh: true });
  });
  globalThis.addEventListener("plugin-refresh-done", () => {
    document.getElementById("plugin-refresh-btn")?.classList.remove("is-refreshing");
  });
};

export const app_init = () => {
  const app_node = document.getElementById("app") as HTMLElement;
  if (!app_node) {
    return;
  }
  registerTemplates(TplToHtml);
  const searchHtml = TplToHtml.renderString(tpl_search, {
    id: "plugin-search",
    placeholder: "搜索插件",
  });
  const tabsHtml = TplToHtml.renderString(tpl_vg_tabs, {
    id: "kind-tabs",
    items: TABS.map((tab, index) => ({
      key: tab.key,
      title: tab.title,
      active: index === 0,
    })),
  });
  const toolbarHtml = `
  <div id="kind-tabs-wrap">${tabsHtml}</div>
  <div class="tpl-page-toolbar plugin-toolbar">
    <span class="plugin-refresh-wrap" id="plugin-refresh-wrap">
      <button class="vg-btn btn-icons btn-size-sm" type="button" id="plugin-refresh-btn" title="刷新" aria-label="刷新">
        <i class="vg-icon icon-refresh" aria-hidden="true"></i>
      </button>
      <span id="catalog-meta" class="plugin-catalog-meta" role="status"></span>
    </span>
    <button class="vg-btn btn-icons btn-size-sm btn-type-brand" type="button" id="plugin-add-btn" title="添加插件" aria-label="添加插件">
      <i class="vg-icon icon-plus" aria-hidden="true"></i>
    </button>
    <div id="plugin-category-slot" class="plugin-category-slot"></div>
    <div class="flex1"></div>
    <span id="plugin-search-wrap">${searchHtml}</span>
  </div>`;
  app_node.innerHTML = TplToHtml.renderString(material_tpl, {
    title: "设计工具",
    dataPage: "plugins",
    slots: {
      toolbar: { html: toolbarHtml },
      body: {
        html: `
  <section class="tpl-page-section">
    <div id="all-cards-content" class="overflow-y set-scrollbar"></div>
  </section>`,
      },
    },
  });
  updateToolbar();
  bind_toolbar();

  // 支持从对话引导跳转带入搜索词：/plugins?q=关键词
  try {
    const q = new URLSearchParams(globalThis.location.search).get("q");
    const search = document.getElementById("plugin-search") as
      | HTMLInputElement
      | null;
    if (q && search) {
      search.value = q;
      emitFilterChange({ keyword: q });
    }
  } catch {
    // 忽略 URL 解析失败
  }
};
