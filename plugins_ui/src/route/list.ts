import { card_tpl } from "../templates.ts";
import { removePlugin } from "../apis/plugins.ts";
import {
  format_catalog_date,
  loadMergedPlugins,
  loadMergedSoftware,
  type MergedPlugin,
} from "../apis/plugin_catalog.ts";
import type { Tpl } from "@funxdata/pages/tplstype";
import { tpl_page_empty } from "@funxdata/template/uicomps";
import { tpl_dialog_alert } from "@funxdata/template/uicomps";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

type ModuleKind = "plugins" | "software";

let currentPlugins: MergedPlugin[] = [];
let activeKind: ModuleKind = "plugins";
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

const showSettings = (plugin: MergedPlugin) => {
  const popup = document.getElementById("popup");
  if (!popup) return;

  popup.innerHTML = `
    <div style="position:fixed;inset:0;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;z-index:9999">
      <div style="background:#fff;border-radius:10px;padding:20px;min-width:320px;max-width:90vw">
        <h4 style="margin-bottom:12px">${escapeHtml(plugin.name ?? plugin.uuid)}</h4>
        <p>类型：${escapeHtml(plugin.type_label)}</p>
        <p>标识：${escapeHtml(plugin.uuid)}</p>
        <p>状态：${escapeHtml(plugin.status_text)}</p>
        <p>安装路径：${escapeHtml(plugin.install_path ?? "-")}</p>
        <p>启用：${plugin.enabled ? "是" : "否"}</p>
        ${plugin.remote_updated_at ? `<p>远端更新：${escapeHtml(plugin.updated_at_text ?? plugin.remote_updated_at)}</p>` : ""}
        <div style="margin-top:16px;text-align:right">
          <button class="vg-btn" data-action="close-settings">关闭</button>
        </div>
      </div>
    </div>`;

  popup
    .querySelector('[data-action="close-settings"]')
    ?.addEventListener("click", () => {
      popup.innerHTML = "";
    });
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
        button.closest(".tpl-card")?.querySelector(".vg-dropdowns-content")
          ?.classList.toggle("hide");
        return;
      }
      if (!uuid || !action) return;

      if (action === "settings") {
        const plugin = currentPlugins.find((item) => item.uuid === uuid);
        if (plugin) showSettings(plugin);
        return;
      }

      if (action === "install") {
        await showAlert(
          "提示",
          activeKind === "software"
            ? "软件安装 / 更新由 dytes 管理，请在应用内执行更新安装。"
            : "插件安装 / 更新由 dytes 管理，请在应用内执行更新安装。",
        );
        return;
      }

      if (action === "uninstall" && activeKind === "software") {
        await showAlert("提示", "软件安装 / 卸载由 dytes 管理，请在应用内执行。");
        return;
      }

      button.classList.add("disabled");
      try {
        if (action === "uninstall") {
          await removePlugin(uuid);
        }
        await refresh();
      } catch (error) {
        console.error(`${action} 插件失败:`, error);
        await showAlert("操作失败", (error as Error).message);
        button.classList.remove("disabled");
      }
    });
  });
};

const render = async (node: HTMLElement) => {
  const { plugins: allPlugins, catalogUpdatedAt } = activeKind === "software"
    ? await loadMergedSoftware()
    : await loadMergedPlugins();
  currentPlugins = allPlugins;

  const kw = searchKeyword.trim().toLowerCase();
  const filtered = kw
    ? currentPlugins.filter((item) =>
      `${item.name} ${item.uuid} ${item.desc ?? ""}`.toLowerCase().includes(kw)
    )
    : currentPlugins;

  const metaEl = document.getElementById("catalog-meta");
  if (metaEl) {
    const label = activeKind === "software" ? "软件" : "插件";
    metaEl.textContent = catalogUpdatedAt
      ? `${label}清单更新于 ${format_catalog_date(catalogUpdatedAt) ?? catalogUpdatedAt} · 每天自动更新`
      : "";
  }

  if (filtered.length === 0) {
    const empty = kw
      ? {
        title: "没有匹配的结果",
        description: `没有找到与「${searchKeyword.trim()}」匹配的内容`,
      }
      : {
        title: activeKind === "software" ? "暂无软件" : "暂无插件",
        description: activeKind === "software"
          ? "未获取到软件清单（/design_soft/packages.json），请稍后重试"
          : "未获取到插件清单（/design_plugins/packages.json），请稍后重试",
      };
    node.innerHTML = await TplToHtml.renderString(tpl_page_empty, { empty });
    return;
  }

  node.innerHTML = "";
  const cards_html = await TplToHtml.renderString(card_tpl, { lists: filtered });
  node.insertAdjacentHTML("beforeend", cards_html);
  bindActions(node, () => render(node));
};

// 工具栏切换（插件 / 软件、搜索关键字）由 route/app.ts 派发 plugin-filter-change 事件
// 路由重新进入时替换旧监听，避免叠加
// deno-lint-ignore no-explicit-any
const g = globalThis as any;
if (g.__pluginFilterHandler) {
  globalThis.removeEventListener("plugin-filter-change", g.__pluginFilterHandler);
}
g.__pluginFilterHandler = (event: Event) => {
  const detail = (event as CustomEvent).detail ?? {};
  if (detail.kind === "plugins" || detail.kind === "software") {
    activeKind = detail.kind;
  }
  if (typeof detail.keyword === "string") {
    searchKeyword = detail.keyword;
  }
  const node = document.getElementById("all-cards-content");
  if (node) void render(node);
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
  const html = await TplToHtml.renderString(tpl_dialog_alert, { title, message });
  const wrapper = document.createElement("div");
  wrapper.innerHTML = html;
  const dialogBox = wrapper.firstElementChild as HTMLElement | null;
  if (!dialogBox) return;
  document.body.appendChild(dialogBox);
  return new Promise((resolve) => {
    const btn = dialogBox.querySelector(
      '[data-dialog-action="confirm"]',
    ) as HTMLButtonElement | null;
    const close = () => {
      dialogBox.remove();
      resolve();
    };
    if (btn) btn.addEventListener("click", close);
    else close();
  });
}
