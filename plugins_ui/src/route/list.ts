import { tpl_plugin_card as card_tpl } from "@funxdata/template/uicomps";
import {
  installPluginPackage,
  patchPlugin,
  refreshCatalog,
  uninstallPlugin,
  watchInstallProgress,
  type InstallProgress,
} from "../apis/plugins.ts";
import {
  format_catalog_date,
  loadMergedPlugins,
  loadMergedSoftware,
  loadMergedSystemSoftware,
  PLUGIN_CATEGORIES,
  type MergedPlugin,
} from "../apis/plugin_catalog.ts";
import type { Tpl } from "@funxdata/pages/tplstype";
import {
  openDialog,
  tpl_drawer,
  tpl_page_empty,
  tpl_vg_tabs,
} from "@funxdata/template/uicomps";
import { mountPluginMcpPane } from "./mcp.ts";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

type ModuleKind = "plugins" | "system" | "design";

let currentPlugins: MergedPlugin[] = [];
let activeKind: ModuleKind = "plugins";
let activeCategory = "all";
let searchKeyword = "";

const escapeHtml = (text: string): string =>
  text.replace(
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

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

// ---------- 设置抽屉 ----------

const settingsTabsHtml = (): string =>
  TplToHtml.renderString(tpl_vg_tabs, {
    id: "plugin-settings-tabs",
    className: "mb-12",
    items: [
      { key: "basic", title: "基础信息", active: true },
      { key: "mcp", title: "MCP 信息" },
    ],
  });

const drawerBodyHtml = (plugin: MergedPlugin): string => `
  <div id="plugin_settings_body" class="plugin-form">
    <div id="plugin-settings-tabs-wrap">${settingsTabsHtml()}</div>
    <div data-settings-pane="basic">
      <div class="vg-drawers-module">
        <div class="vg-input-group mb-12" data-field="name">
          <label class="vg-input-group-label">名称</label>
          <input class="vg-input" id="plugin-setting-name" maxlength="120"
            value="${escapeHtml(String(plugin.name ?? ""))}" placeholder="插件名称">
        </div>
        <div class="vg-input-group mb-12" data-field="desc">
          <label class="vg-input-group-label">介绍</label>
          <textarea class="vg-input" id="plugin-setting-desc" rows="4"
            placeholder="插件介绍（保存后同步搜索索引）">${escapeHtml(String(plugin.desc ?? ""))}</textarea>
        </div>
        <p class="plugin-settings-meta">
          类型：${escapeHtml(plugin.type_label)} · 状态：${escapeHtml(plugin.status_text)}
        </p>
        <p class="plugin-settings-meta is-break">
          标识：${escapeHtml(String(plugin.uuid ?? "-"))}
        </p>
        <p class="plugin-settings-meta is-break is-last">
          安装路径：${escapeHtml(String(plugin.install_path ?? "-"))}
        </p>
        <div class="plugin-settings-actions">
          <button class="vg-btn btn-size-sm btn-type-brand" type="button" id="plugin-setting-save">保存</button>
          <span id="plugin-setting-msg" class="plugin-form-msg"></span>
        </div>
      </div>
    </div>
    <div data-settings-pane="mcp" class="plugin-settings-pane" hidden>
      <div class="vg-drawers-module" id="plugin-mcp-pane">
        <p class="plugin-mcp-note">MCP 信息加载中…</p>
      </div>
    </div>
  </div>`;

const bindSettingsTabs = (onActivate?: (key: string) => void) => {
  const tabs = document.getElementById("plugin-settings-tabs");
  if (!tabs) return;
  const activate = (key: string) => {
    tabs.querySelectorAll<HTMLElement>("li[data-tab]").forEach((li) => {
      const active = li.dataset.tab === key;
      li.classList.toggle("select", active);
      li.querySelector("button")?.setAttribute("aria-selected", String(active));
    });
    document
      .querySelectorAll<HTMLElement>("#plugin_settings_body [data-settings-pane]")
      .forEach((pane) => {
        pane.hidden = pane.dataset.settingsPane !== key;
      });
    onActivate?.(key);
  };
  tabs.addEventListener("click", (event) => {
    const li = (event.target as HTMLElement).closest<HTMLElement>("li[data-tab]");
    if (!li) return;
    activate(li.dataset.tab ?? "basic");
  });
  activate("basic");
};

const closeSettingsDrawer = () => {
  const popup = document.getElementById("popup");
  const dialog = popup?.querySelector("dialog.vg-drawers") as HTMLDialogElement | null;
  if (dialog?.open) dialog.close();
  if (popup) popup.innerHTML = "";
};

const openSettingsDrawer = async (
  plugin: MergedPlugin,
  refresh: () => Promise<void>,
) => {
  const popup = document.getElementById("popup");
  if (!popup) return;
  closeSettingsDrawer();
  popup.innerHTML = await TplToHtml.renderString(tpl_drawer, {
    id: "plugin-settings-drawer",
    title: "插件设置",
    placement: "end",
    size: "lg",
    body: drawerBodyHtml(plugin),
    footer: `<button class="vg-btn btn-size-sm" type="button" data-drawer-close>关闭</button>`,
  });

  const dialog = popup.querySelector("dialog.vg-drawers") as HTMLDialogElement | null;
  dialog?.addEventListener("click", (event) => {
    if (event.target === dialog) closeSettingsDrawer();
  });
  dialog?.addEventListener("close", () => {
    if (popup.querySelector("dialog.vg-drawers") === dialog) {
      popup.innerHTML = "";
    }
  });
  if (dialog) {
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }

  popup.querySelectorAll("[data-drawer-close]").forEach((node) => {
    node.addEventListener("click", () => closeSettingsDrawer());
  });
  let mcpLoaded = false;
  bindSettingsTabs((key) => {
    if (key === "mcp" && !mcpLoaded) {
      mcpLoaded = true;
      const pane = document.getElementById("plugin-mcp-pane");
      if (pane) void mountPluginMcpPane(pane, String(plugin.uuid ?? ""));
    }
  });

  const save = document.getElementById("plugin-setting-save") as HTMLButtonElement | null;
  save?.addEventListener("click", async () => {
    const nameEl = document.getElementById("plugin-setting-name") as HTMLInputElement | null;
    const descEl = document.getElementById("plugin-setting-desc") as HTMLTextAreaElement | null;
    const msg = document.getElementById("plugin-setting-msg");
    const name = (nameEl?.value ?? "").trim();
    const desc = descEl?.value ?? "";
    if (!name) {
      if (msg) {
        msg.textContent = "名称不能为空";
        msg.classList.add("is-error");
      }
      return;
    }
    save.classList.add("disabled");
    try {
      await patchPlugin(plugin.uuid, { name, desc });
      plugin.name = name;
      plugin.desc = desc;
      if (msg) {
        msg.textContent = "已保存，搜索索引已同步";
        msg.classList.remove("is-error");
      }
      await refresh();
    } catch (error) {
      if (msg) {
        msg.textContent = `保存失败：${errorMessage(error)}`;
        msg.classList.add("is-error");
      }
    } finally {
      save.classList.remove("disabled");
    }
  });

};

// ---------- 卡片操作菜单（fixed 浮层，避免被卡片/滚动容器裁剪） ----------

const resetCardMenu = (menu: HTMLElement) => {
  menu.classList.add("hide");
  menu.style.position = "";
  menu.style.left = "";
  menu.style.top = "";
  menu.style.right = "";
  menu.style.bottom = "";
  menu.style.zIndex = "";
  menu.style.width = "";
  menu.style.minWidth = "";
  menu.closest(".tpl-card")?.classList.remove("menu-open");
};

const closeAllCardMenus = (except?: HTMLElement) => {
  document.querySelectorAll<HTMLElement>(".vg-dropdowns-content").forEach((menu) => {
    if (menu !== except) resetCardMenu(menu);
  });
};

const toggleCardMenu = (button: HTMLElement) => {
  const wrapper = button.closest(".vg-dropdowns");
  const menu = wrapper?.querySelector<HTMLElement>(".vg-dropdowns-content") ??
    null;
  if (!menu) return;
  const wasHidden = menu.classList.contains("hide");
  closeAllCardMenus(menu);
  if (!wasHidden) {
    resetCardMenu(menu);
    return;
  }
  const card = button.closest(".tpl-card") as HTMLElement | null;
  card?.classList.add("menu-open");
  menu.classList.remove("hide");
  menu.style.position = "fixed";
  menu.style.right = "auto";
  menu.style.bottom = "auto";
  menu.style.width = "max-content";
  menu.style.minWidth = "6.5rem";
  menu.style.zIndex = "10000";

  const rect = button.getBoundingClientRect();
  const menuRect = menu.getBoundingClientRect();
  const gap = 4;
  const margin = 8;
  let left = rect.right - menuRect.width;
  if (left < margin) left = margin;
  const maxLeft = window.innerWidth - menuRect.width - margin;
  if (left > maxLeft) left = Math.max(margin, maxLeft);
  let top = rect.bottom + gap;
  if (top + menuRect.height > window.innerHeight - margin) {
    top = Math.max(margin, rect.top - menuRect.height - gap);
  }
  menu.style.left = `${Math.round(left)}px`;
  menu.style.top = `${Math.round(top)}px`;
};

// 点击空白处 / 滚动 / 窗口变化时收起菜单
if (!(globalThis as { __pluginMenuBound?: boolean }).__pluginMenuBound) {
  (globalThis as { __pluginMenuBound?: boolean }).__pluginMenuBound = true;
  document.addEventListener("click", (event) => {
    const target = event.target as HTMLElement | null;
    if (
      target?.closest(".vg-dropdowns-content") ||
      target?.closest('[data-action="menu"]')
    ) {
      return;
    }
    closeAllCardMenus();
  });
  const closeOnScroll = (event?: Event) => {
    const target = event?.target as Node | null;
    if (
      target instanceof HTMLElement &&
      target.closest(".vg-dropdowns-content")
    ) {
      return;
    }
    closeAllCardMenus();
  };
  window.addEventListener("scroll", closeOnScroll, true);
  window.addEventListener("resize", () => closeAllCardMenus());
}

const attachInstallOverlay = (
  card: HTMLElement | null,
): { update: (progress: InstallProgress) => void; close: () => void } => {
  if (!card) return { update: () => undefined, close: () => undefined };
  card.querySelector(".plugin-install-mask")?.remove();
  const mask = document.createElement("div");
  mask.className = "plugin-install-mask";
  mask.innerHTML =
    `<div class="plugin-install-spinner"><span class="plugin-install-percent">0%</span></div>`;
  card.appendChild(mask);
  const percentEl = mask.querySelector<HTMLElement>(".plugin-install-percent");
  let current = 0;
  return {
    update: (progress: InstallProgress) => {
      const value = Number(progress?.percent ?? 0);
      if (!Number.isFinite(value)) return;
      current = Math.max(current, Math.min(100, Math.round(value)));
      if (percentEl) percentEl.textContent = `${current}%`;
    },
    close: () => mask.remove(),
  };
};

const bindActions = (node: HTMLElement, refresh: () => Promise<void>) => {
  node.querySelectorAll<HTMLElement>("[data-action]").forEach((button) => {
    button.addEventListener("click", async (event) => {
      event.preventDefault();
      event.stopPropagation();

      const uuid = button.dataset.uuid ||
        button.closest("[data-uuid]")?.getAttribute("data-uuid") || undefined;
      const action = button.dataset.action;
      if (action === "menu") {
        toggleCardMenu(button);
        return;
      }
      if (!uuid || !action) return;
      closeAllCardMenus();

      if (action === "settings") {
        const plugin = currentPlugins.find((item) => item.uuid === uuid);
        if (plugin) await openSettingsDrawer(plugin, refresh);
        return;
      }

      if (action === "install") {
        if (activeKind === "system") {
          await showAlert(
            "提示",
            "系统软件安装 / 更新由 dytes 管理，请在应用内执行更新安装。",
          );
          return;
        }
        const plugin = currentPlugins.find((item) => item.uuid === uuid);
        const name = String(plugin?.name ?? uuid);
        const packageType = activeKind === "design"
          ? "design_soft"
          : "design_plugins";
        const card = button.closest<HTMLElement>(".tpl-card");
        const overlay = attachInstallOverlay(card);
        const stopProgress = watchInstallProgress(name, (progress) => {
          overlay.update(progress);
        });
        button.classList.add("disabled");
        try {
          await installPluginPackage(name, undefined, packageType);
          overlay.update({ percent: 100 });
          await refresh();
        } catch (error) {
          console.error("install 插件失败:", error);
          await showAlert("安装失败", errorMessage(error));
          button.classList.remove("disabled");
        } finally {
          stopProgress();
          overlay.close();
        }
        return;
      }

      if (action === "uninstall" && activeKind === "system") {
        await showAlert(
          "提示",
          "系统软件安装 / 卸载由 dytes 管理，请在应用内执行。",
        );
        return;
      }

      button.classList.add("disabled");
      try {
        if (action === "uninstall") {
          const plugin = currentPlugins.find((item) => item.uuid === uuid);
          const packageType =
            activeKind === "design" || plugin?.plugins_type === "design_soft"
              ? "design_soft"
              : "design_plugins";
          await uninstallPlugin(uuid, plugin?.name, packageType);
        }
        await refresh();
      } catch (error) {
        console.error(`${action} 插件失败:`, error);
        await showAlert("操作失败", errorMessage(error));
        button.classList.remove("disabled");
      }
    });
  });
};

const categoryBarHtml = (): string => {
  if (activeKind !== "plugins") return "";
  const items = [
    { key: "all", title: "全部" },
    ...PLUGIN_CATEGORIES.map((category) => ({
      key: category.key,
      title: category.title,
    })),
  ];
  return `<div id="plugin-category-bar" class="plugin-category-buttons" role="group" aria-label="插件分类">${
    items.map((item) =>
      `<button class="vg-btn btn-size-xs${
        item.key === activeCategory ? " btn-type-brand" : ""
      }" type="button" data-category="${escapeHtml(item.key)}">${
        escapeHtml(item.title)
      }</button>`
    ).join("")
  }</div>`;
};

const renderCategoryBar = () => {
  const slot = document.getElementById("plugin-category-slot");
  if (!slot) return;
  slot.innerHTML = categoryBarHtml();
  slot.querySelectorAll<HTMLElement>("[data-category]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCategory = btn.dataset.category ?? "all";
      const node = document.getElementById("all-cards-content");
      if (node) void render(node);
    });
  });
};

const META_VISIBLE_MS = 10_000;
let metaHideTimer: number | null = null;

/** 更新清单提示文本：默认只供刷新按钮 hover 查看；flash=true 时显示 10 秒后自动隐藏。 */
const setCatalogMeta = (text: string, flash = false) => {
  const el = document.getElementById("catalog-meta");
  if (!el) return;
  el.textContent = text;
  if (metaHideTimer !== null) {
    clearTimeout(metaHideTimer);
    metaHideTimer = null;
  }
  if (flash) {
    el.classList.add("is-visible");
    metaHideTimer = setTimeout(() => {
      el.classList.remove("is-visible");
      metaHideTimer = null;
    }, META_VISIBLE_MS);
  } else {
    el.classList.remove("is-visible");
  }
};

const render = async (
  node: HTMLElement,
  options: { flashMeta?: boolean } = {},
) => {
  node.onclick = null;
  node.removeAttribute("data-page");
  const metaEl = document.getElementById("catalog-meta");

  const { plugins: allPlugins, catalogUpdatedAt } =
    activeKind === "design"
      ? await loadMergedSoftware()
      : activeKind === "system"
      ? await loadMergedSystemSoftware()
      : await loadMergedPlugins();
  currentPlugins = allPlugins;

  const kw = searchKeyword.trim().toLowerCase();
  const filtered = currentPlugins.filter((item) => {
    if (
      activeKind === "plugins" && activeCategory !== "all" &&
      item.plugins_type !== activeCategory
    ) {
      return false;
    }
    if (!kw) return true;
    return `${item.name} ${item.uuid} ${item.desc ?? ""}`.toLowerCase()
      .includes(kw);
  });

  renderCategoryBar();

  if (metaEl) {
    const label = activeKind === "design"
      ? "设计软件"
      : activeKind === "system"
      ? "系统软件"
      : "插件";
    const text = catalogUpdatedAt
      ? `${label}清单更新于 ${
        format_catalog_date(catalogUpdatedAt) ?? catalogUpdatedAt
      } · 每天自动更新`
      : `${label}清单暂无更新时间`;
    setCatalogMeta(text, Boolean(options.flashMeta));
  }

  if (filtered.length === 0) {
    const empty = kw
      ? {
        title: "没有匹配的结果",
        description: `没有找到与「${searchKeyword.trim()}」匹配的内容`,
      }
      : activeKind === "system"
      ? {
        title: "暂无系统软件",
        description: "未检测到 sys 分类的本地系统软件",
      }
      : activeKind === "design"
      ? {
        title: "暂无设计软件",
        description: "未获取到设计软件清单（/design_soft/packages.json），请稍后重试",
      }
      : activeCategory !== "all"
      ? { title: "该分类暂无插件", description: "当前分类下没有本地已安装的插件" }
      : {
        title: "暂无插件",
        description: "未获取到插件清单（/design_plugins/packages.json），请稍后重试",
      };
    node.innerHTML = await TplToHtml.renderString(tpl_page_empty, { empty });
    return;
  }

  const cards_html = await TplToHtml.renderString(card_tpl, {
    lists: filtered,
    size: "sm",
  });
  node.innerHTML =
    `<div class="tpl-grid tpl-grid--compact">${cards_html}</div>`;
  const grid = node.querySelector<HTMLElement>(".tpl-grid");
  if (grid) bindActions(grid, () => render(node));
};

// 工具栏切换（插件 / 系统软件 / 设计软件、搜索关键字）由 route/app.ts 派发
// plugin-filter-change 事件；路由重新进入时替换旧监听，避免叠加。
// deno-lint-ignore no-explicit-any
const g = globalThis as any;
if (g.__pluginFilterHandler) {
  globalThis.removeEventListener("plugin-filter-change", g.__pluginFilterHandler);
}
g.__pluginFilterHandler = async (event: Event) => {
  const detail = (event as CustomEvent).detail ?? {};
  if (
    detail.kind === "plugins" || detail.kind === "system" ||
    detail.kind === "design"
  ) {
    activeKind = detail.kind;
  }
  if (typeof detail.keyword === "string") {
    searchKeyword = detail.keyword;
  }
  const node = document.getElementById("all-cards-content");
  try {
    if (detail.refresh) {
      if (activeKind === "system") {
        // 系统软件来自本地 plugins 表的 sys 分类，只需要重新读取本地记录，
        // 不依赖 dytes 同步线上包索引。
        setCatalogMeta("正在刷新本地系统软件…", true);
      } else {
        setCatalogMeta("正在同步线上包索引…", true);
        try {
          await refreshCatalog();
        } catch (error) {
          console.error("同步线上包索引失败:", error);
          await showAlert("同步失败", errorMessage(error));
        }
      }
    }
    if (node) await render(node, { flashMeta: Boolean(detail.refresh) });
  } catch (error) {
    console.error("刷新插件列表失败:", error);
  } finally {
    globalThis.dispatchEvent(new CustomEvent("plugin-refresh-done"));
  }
};
globalThis.addEventListener("plugin-filter-change", g.__pluginFilterHandler);

export const plugins_list = async () => {
  const plugins_node = document.getElementById("all-cards-content");
  if (!plugins_node) return;

  try {
    await render(plugins_node as HTMLElement);
  } catch (error) {
    console.error("获取插件列表失败:", error);
    plugins_node.innerHTML = await TplToHtml.renderString(tpl_page_empty, {
      empty: { title: "加载失败", description: "请刷新重试" },
    });
  }
};

/** 页面内对话框，替代阻塞式 alert()。 */
async function showAlert(title: string, message: string): Promise<void> {
  const popup = document.getElementById("popup");
  if (popup) {
    await openDialog(popup, { kind: "alert", title, message });
    return;
  }
  const host = document.createElement("div");
  document.body.appendChild(host);
  await openDialog(host, { kind: "alert", title, message });
  host.remove();
}
