// src/route/create_plugin.ts
// 插件页「添加插件」抽屉：直接通过 plugin_lib.post_plugins 创建插件记录。
import { insertPlugin } from "../apis/plugins.ts";
import type { Tpl } from "@funxdata/pages/tplstype";
import { tpl_drawer } from "@funxdata/template/uicomps";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

const PLUGIN_TYPE_OPTIONS = [
  { value: "design_plugins", label: "设计插件" },
  { value: "plugins", label: "插件" },
  { value: "chat_plugins", label: "对话插件" },
  { value: "sys_plugins", label: "系统插件" },
  { value: "common_plugins", label: "通用插件" },
];

const STATUS_OPTIONS = [
  { value: "draft", label: "草稿（draft）" },
  { value: "review", label: "审核中（review）" },
  { value: "published", label: "已发布（published）" },
  { value: "offline", label: "已下线（offline）" },
  { value: "deprecated", label: "已废弃（deprecated）" },
];

const createBodyHtml = (): string => `
  <div id="plugin_create_body" class="plugin-form">
    <div class="vg-drawers-module">
      <div class="vg-input-group mb-12" data-field="name">
        <label class="vg-input-group-label">插件名称 <span class="plugin-form-required">*</span></label>
        <input class="vg-input" id="plugin-create-name" maxlength="120" autocomplete="off"
          placeholder="例如 demo_design">
      </div>
      <div class="vg-input-group mb-12" data-field="type">
        <label class="vg-input-group-label">插件类型</label>
        <select class="vg-select" id="plugin-create-type">
          ${
  PLUGIN_TYPE_OPTIONS.map((item) =>
    `<option value="${item.value}">${item.label}</option>`
  ).join("")
}
        </select>
      </div>
      <div class="plugin-form-row mb-12">
        <div class="vg-input-group" data-field="version">
          <label class="vg-input-group-label">版本</label>
          <input class="vg-input" id="plugin-create-version" value="1.0.0" maxlength="40" autocomplete="off">
        </div>
        <div class="vg-input-group" data-field="status">
          <label class="vg-input-group-label">状态</label>
          <select class="vg-select" id="plugin-create-status">
            ${
  STATUS_OPTIONS.map((item) =>
    `<option value="${item.value}">${item.label}</option>`
  ).join("")
}
          </select>
        </div>
      </div>
      <div class="vg-input-group mb-12" data-field="desc">
        <label class="vg-input-group-label">介绍</label>
        <textarea class="vg-input" id="plugin-create-desc" rows="4"
          placeholder="插件介绍（保存后写入 plugins 表并同步搜索索引）"></textarea>
      </div>
      <p class="plugin-form-tip">
        记录写入 plugin_lib 的 plugins 表（未安装状态，安装 / 卸载仍由 dytes 管理）。
      </p>
      <div class="plugin-form-actions">
        <button class="vg-btn btn-size-sm btn-type-brand" type="button" id="plugin-create-submit">创建插件</button>
        <button class="vg-btn btn-size-sm" type="button" data-drawer-close>取消</button>
        <span id="plugin-create-msg" class="plugin-form-msg"></span>
      </div>
    </div>
  </div>`;

/** 打开添加插件抽屉；创建成功返回插件名称，取消 / 关闭返回 null。 */
export const openCreatePluginDrawer = async (): Promise<string | null> => {
  const popup = document.getElementById("popup");
  const host = popup ?? document.createElement("div");
  if (!popup) document.body.appendChild(host);
  host.innerHTML = await TplToHtml.renderString(tpl_drawer, {
    id: "plugin-create-drawer",
    title: "添加插件",
    placement: "end",
    size: "md",
    body: createBodyHtml(),
    footer:
      `<button class="vg-btn btn-size-sm" type="button" data-drawer-close>关闭</button>`,
  });

  const dialog = host.querySelector("dialog.vg-drawers") as HTMLDialogElement | null;
  return await new Promise<string | null>((resolve) => {
    let settled = false;
    const finish = (createdName: string | null) => {
      if (settled) return;
      settled = true;
      if (dialog?.open) dialog.close();
      host.innerHTML = "";
      if (!popup) host.remove();
      resolve(createdName);
    };

    host.querySelectorAll("[data-drawer-close]").forEach((node) => {
      node.addEventListener("click", () => finish(null));
    });
    dialog?.addEventListener("click", (event) => {
      if (event.target === dialog) finish(null);
    });
    dialog?.addEventListener("close", () => finish(null));
    if (dialog) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }

    const submit = document.getElementById("plugin-create-submit") as
      | HTMLButtonElement
      | null;
    const nameInput = document.getElementById("plugin-create-name") as
      | HTMLInputElement
      | null;
    const msg = document.getElementById("plugin-create-msg");
    const setMsg = (text: string, isError = false) => {
      if (!msg) return;
      msg.textContent = text;
      msg.classList.toggle("is-error", isError);
    };
    nameInput?.focus();

    submit?.addEventListener("click", async () => {
      const name = nameInput?.value.trim() ?? "";
      const desc =
        (document.getElementById("plugin-create-desc") as HTMLTextAreaElement | null)
          ?.value ?? "";
      const pluginsType =
        (document.getElementById("plugin-create-type") as HTMLSelectElement | null)
          ?.value || "design_plugins";
      const version =
        (document.getElementById("plugin-create-version") as HTMLInputElement | null)
          ?.value.trim() || "1.0.0";
      const status =
        (document.getElementById("plugin-create-status") as HTMLSelectElement | null)
          ?.value || "draft";
      if (!name) {
        setMsg("请填写插件名称", true);
        nameInput?.focus();
        return;
      }
      submit?.classList.add("disabled");
      setMsg("正在创建…");
      try {
        await insertPlugin({
          name,
          desc,
          plugins_type: pluginsType,
          version,
          status,
        });
        finish(name);
      } catch (error) {
        setMsg(
          `创建失败：${error instanceof Error ? error.message : String(error)}`,
          true,
        );
        submit?.classList.remove("disabled");
      }
    });
  });
};
