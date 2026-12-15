import { card_tpl } from "../templates.ts";
import {
  getPlugins,
  removePlugin,
  type PluginRecord,
} from "../apis/plugins.ts";
import type { Tpl } from "@funxdata/pages/tplstype";
import { tpl_page_empty } from "@funxdata/template/uicomps";
import { tpl_dialog_alert } from "@funxdata/template/uicomps";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

let currentPlugins: PluginRecord[] = [];
let activeType = "";

const showSettings = (plugin: PluginRecord) => {
  const popup = document.getElementById("popup");
  if (!popup) return;

  popup.innerHTML = `
    <div style="position:fixed;inset:0;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;z-index:9999">
      <div style="background:#fff;border-radius:10px;padding:20px;min-width:320px;max-width:90vw">
        <h4 style="margin-bottom:12px">${plugin.name ?? plugin.uuid}</h4>
        <p>UUID：${plugin.uuid}</p>
        <p>状态：${plugin.installed ? "已安装" : "未安装"}</p>
        <p>路径：${plugin.install_path ?? "-"}</p>
        <p>启用：${plugin.enabled ? "是" : "否"}</p>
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

      // plugin_lib 1.1.0 的安装由 dytes 按包目录执行，页面只展示状态。
      if (action === "install") {
        await showAlert("提示", "插件安装由 dytes 管理，请在应用内执行更新安装。");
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
  const { list } = await getPlugins({ page: 1, page_size: 100 });
  currentPlugins = list ?? [];
  const plugins = activeType
    ? currentPlugins.filter((item) => (item.plugins_type?.trim() || "未分类") === activeType)
    : currentPlugins;

  if (plugins.length === 0) {
    node.innerHTML = await TplToHtml.renderString(tpl_page_empty, {
      empty: { title: "暂无插件", description: "安装插件后会显示在这里" },
    });
    return;
  }

  node.innerHTML = "";
  const cards_html = await TplToHtml.renderString(card_tpl, { lists: plugins });
  node.insertAdjacentHTML("beforeend", cards_html);
  bindActions(node, () => render(node));
};

// 路由重新进入时先移除旧监听，避免叠加
// deno-lint-ignore no-explicit-any
const g = globalThis as any;
if (g.__pluginTypeChangeHandler) {
  globalThis.removeEventListener("plugin-type-change", g.__pluginTypeChangeHandler);
}
const onPluginTypeChange = (event: Event) => {
  activeType = (event as CustomEvent).detail || "";
  const node = document.getElementById("all-cards-content");
  if (node) render(node);
};
g.__pluginTypeChangeHandler = onPluginTypeChange;
globalThis.addEventListener("plugin-type-change", onPluginTypeChange);

export const plugins_list = async () => {
  const plugins_node = document.getElementById("all-cards-content");
  if (!plugins_node) return;

  try {
    await render(plugins_node as HTMLElement);
  } catch (error) {
    console.error("获取插件列表失败:", error);
    plugins_node.innerHTML = await TplToHtml.renderString(tpl_page_empty, {
      empty: { title: "插件列表加载失败", description: "请刷新重试" },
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
