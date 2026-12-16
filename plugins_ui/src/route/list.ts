import { card_tpl } from "../templates.ts";
import {
  deleteSkill,
  getSkill,
  getSkills,
  patchPlugin,
  postSkill,
  removePlugin,
  updateSkill,
} from "../apis/plugins.ts";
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
let drawerPlugin: MergedPlugin | null = null;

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

const drawerHtml = (plugin: MergedPlugin): string => `
  <dialog class="vg-drawers vg-drawers--end" id="plugin-settings-drawer"
          data-plugin-drawer="settings"
          aria-labelledby="plugin-settings-title"
          data-drawer-backdrop="true" data-drawer-keyboard="true" data-drawer-scroll="false">
      <div class="vg-drawers-header">
        <h5 class="vg-drawers-title" id="plugin-settings-title">插件设置</h5>
        <button class="vg-btn btn-icons btn-size-sm" type="button" data-drawer-close aria-label="关闭">
          <i class="vg-icon icon-close" aria-hidden="true"></i>
        </button>
      </div>
      <div class="vg-drawers-body" id="plugin_settings_body">
        <div class="vg-drawers-module">
          <p class="vg-drawers-module-title" style="margin:0 0 10px;">基本信息</p>
          <div class="vg-input-group mb-12" data-field="name">
            <label class="vg-input-group-label">名称</label>
            <input class="vg-input" id="plugin-setting-name" maxlength="120"
              value="${escapeHtml(String(plugin.name ?? ""))}" placeholder="插件名称">
          </div>
          <div class="vg-input-group mb-12" data-field="desc">
            <label class="vg-input-group-label">介绍</label>
            <textarea class="vg-input" id="plugin-setting-desc" rows="4"
              style="width:100%;height:auto;min-height:84px;"
              placeholder="插件介绍（保存后同步搜索索引）">${escapeHtml(String(plugin.desc ?? ""))}</textarea>
          </div>
          <p style="margin:0 0 6px;font-size:12px;color:#64748b;">
            类型：${escapeHtml(plugin.type_label)} · 状态：${escapeHtml(plugin.status_text)}
          </p>
          <p style="margin:0 0 6px;font-size:12px;color:#64748b;word-break:break-all;">
            标识：${escapeHtml(String(plugin.uuid ?? "-"))}
          </p>
          <p style="margin:0 0 12px;font-size:12px;color:#64748b;word-break:break-all;">
            安装路径：${escapeHtml(String(plugin.install_path ?? "-"))}
          </p>
          <div style="display:flex;align-items:center;gap:8px;">
            <button class="vg-btn btn-size-sm btn-type-brand" type="button" id="plugin-setting-save">保存</button>
            <span id="plugin-setting-msg" style="font-size:12px;color:#64748b;"></span>
          </div>
        </div>
        <div class="vg-drawers-module">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
            <p class="vg-drawers-module-title" style="margin:0;">技能（Skills）</p>
            <button class="vg-btn btn-size-sm" type="button" id="plugin-skill-add">新增技能</button>
          </div>
          <div id="plugin-skill-list">
            <p style="margin:0;font-size:12px;color:#64748b;">技能加载中…</p>
          </div>
          <div id="plugin-skill-editor" style="margin-top:10px;"></div>
        </div>
      </div>
      <div class="vg-drawers-footer">
        <button class="vg-btn btn-size-sm" type="button" data-drawer-close>关闭</button>
      </div>
  </dialog>`;

const closeSettingsDrawer = () => {
  const popup = document.getElementById("popup");
  const dialog = popup?.querySelector("dialog.vg-drawers") as HTMLDialogElement | null;
  if (dialog?.open) dialog.close();
  drawerPlugin = null;
  if (popup) popup.innerHTML = "";
};

const skillListHtml = (
  skills: Array<Record<string, unknown>>,
): string => {
  if (skills.length === 0) {
    return `<p style="margin:0;font-size:12px;color:#64748b;">暂无技能，点击「新增技能」添加。</p>`;
  }
  return skills.map((skill) => {
    const id = String(skill.id ?? "");
    const name = String(skill.name ?? id);
    const category = String(skill.category ?? "");
    const enabled = Number(skill.is_enabled ?? 1) ? "启用" : "停用";
    const desc = String(skill.description ?? "");
    return `
      <div class="vg-drawers-module" style="padding:8px 10px;margin-bottom:8px;border:1px solid #e2e8f0;border-radius:8px;">
        <div style="display:flex;align-items:center;gap:8px;">
          <div style="flex:1;min-width:0;">
            <p style="margin:0;font-size:13px;font-weight:600;word-break:break-all;">
              ${escapeHtml(name)} <span style="font-weight:400;color:#94a3b8;font-size:12px;">(${escapeHtml(id)})</span>
            </p>
            <p style="margin:2px 0 0;font-size:12px;color:#64748b;word-break:break-all;">
              ${escapeHtml(category)} · ${enabled}${desc ? ` · ${escapeHtml(desc)}` : ""}
            </p>
          </div>
          <button class="vg-btn btn-size-sm" type="button" data-skill-edit="${escapeHtml(id)}">编辑</button>
          <button class="vg-btn btn-size-sm color-error" type="button" data-skill-delete="${escapeHtml(id)}">删除</button>
        </div>
      </div>`;
  }).join("");
};

const skillEditorHtml = (skill: Record<string, unknown>, isNew: boolean): string => {
  const id = String(skill.id ?? "");
  const value = (key: string, fallback = "") =>
    escapeHtml(String(skill[key] ?? fallback));
  const enabled = Number(skill.is_enabled ?? 1) ? "checked" : "";
  return `
    <div class="vg-drawers-module" style="padding:10px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;">
      <p class="vg-drawers-module-title" style="margin:0 0 8px;">${isNew ? "新增技能" : "编辑技能"}</p>
      <div class="vg-input-group mb-8" data-field="skill-id">
        <label class="vg-input-group-label">技能 ID</label>
        <input class="vg-input" id="plugin-skill-id" value="${escapeHtml(id)}"
          ${isNew ? `placeholder="例如 my_skill_id（全局唯一）"` : "readonly"} maxlength="120">
      </div>
      <div class="vg-input-group mb-8" data-field="skill-name">
        <label class="vg-input-group-label">名称</label>
        <input class="vg-input" id="plugin-skill-name" value="${value("name")}" maxlength="120">
      </div>
      <div class="vg-input-group mb-8" data-field="skill-category">
        <label class="vg-input-group-label">分类</label>
        <input class="vg-input" id="plugin-skill-category" value="${value("category", "plugin")}" maxlength="60">
      </div>
      <div class="vg-input-group mb-8" data-field="skill-description">
        <label class="vg-input-group-label">描述</label>
        <input class="vg-input" id="plugin-skill-description" value="${value("description")}" maxlength="500">
      </div>
      <div class="vg-input-group mb-8" data-field="skill-trigger">
        <label class="vg-input-group-label">触发条件</label>
        <input class="vg-input" id="plugin-skill-trigger" value="${value("trigger")}">
      </div>
      <div style="display:flex;gap:12px;align-items:center;margin-bottom:8px;">
        <div class="vg-input-group" style="width:120px;" data-field="skill-sort">
          <label class="vg-input-group-label">排序</label>
          <input class="vg-input" id="plugin-skill-sort" type="number" value="${value("sort", "0")}">
        </div>
        <label style="display:flex;align-items:center;gap:6px;font-size:12px;color:#475569;">
          <input type="checkbox" id="plugin-skill-enabled" ${enabled}> 启用
        </label>
      </div>
      <div class="vg-input-group mb-8" data-field="skill-content">
        <label class="vg-input-group-label">正文（Markdown）</label>
        <textarea class="vg-input" id="plugin-skill-content" rows="10"
          style="width:100%;height:auto;min-height:160px;">${value("content")}</textarea>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <button class="vg-btn btn-size-sm btn-type-brand" type="button" id="plugin-skill-save">${isNew ? "新增" : "保存"}</button>
        <button class="vg-btn btn-size-sm" type="button" id="plugin-skill-cancel">取消</button>
        <span id="plugin-skill-msg" style="font-size:12px;color:#64748b;"></span>
      </div>
    </div>`;
};

const loadSkills = async (plugin: MergedPlugin) => {
  const list = document.getElementById("plugin-skill-list");
  if (!list) return;
  try {
    const result = await getSkills({ plugin_uuid: plugin.uuid, page_size: 100 });
    const skills = Array.isArray(result?.list) ? result.list : [];
    list.innerHTML = skillListHtml(skills as Array<Record<string, unknown>>);
    bindSkillListActions(plugin);
  } catch (error) {
    list.innerHTML = `<p style="margin:0;font-size:12px;color:#dc2626;">技能加载失败：${
      escapeHtml(errorMessage(error))
    }</p>`;
  }
};

const bindSkillEditorActions = (plugin: MergedPlugin, skillId?: string) => {
  const editor = document.getElementById("plugin-skill-editor");
  const save = document.getElementById("plugin-skill-save");
  const cancel = document.getElementById("plugin-skill-cancel");
  cancel?.addEventListener("click", () => {
    if (editor) editor.innerHTML = "";
  });
  save?.addEventListener("click", async () => {
    if (!editor || !save) return;
    const value = (id: string) =>
      (document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement | null)?.value ?? "";
    const idValue = value("plugin-skill-id").trim() || skillId || "";
    const name = value("plugin-skill-name").trim();
    const category = value("plugin-skill-category").trim() || "plugin";
    const msg = document.getElementById("plugin-skill-msg");
    const setMsg = (text: string, isError = false) => {
      if (msg) {
        msg.textContent = text;
        msg.style.color = isError ? "#dc2626" : "#64748b";
      }
    };
    if (!skillId && !idValue) {
      setMsg("请填写技能 ID", true);
      return;
    }
    if (!name) {
      setMsg("请填写技能名称", true);
      return;
    }
    const enabledEl = document.getElementById("plugin-skill-enabled") as HTMLInputElement | null;
    const sortRaw = parseInt(value("plugin-skill-sort") || "0", 10);
    const payload = {
      name,
      description: value("plugin-skill-description"),
      category,
      trigger: value("plugin-skill-trigger"),
      content: value("plugin-skill-content"),
      is_enabled: enabledEl?.checked ? 1 : 0,
      sort: Number.isFinite(sortRaw) ? sortRaw : 0,
    };
    save.classList.add("disabled");
    try {
      if (skillId) {
        await updateSkill(skillId, payload);
      } else {
        await postSkill({ id: idValue, plugin_uuid: plugin.uuid, ...payload });
      }
      editor.innerHTML = "";
      await loadSkills(plugin);
    } catch (error) {
      setMsg(`保存失败：${errorMessage(error)}`, true);
      save.classList.remove("disabled");
    }
  });
};

const openSkillEditor = async (plugin: MergedPlugin, skillId?: string) => {
  const editor = document.getElementById("plugin-skill-editor");
  if (!editor) return;
  if (!skillId) {
    editor.innerHTML = skillEditorHtml(
      { category: "plugin", is_enabled: 1, sort: 0 },
      true,
    );
    bindSkillEditorActions(plugin);
    return;
  }
  editor.innerHTML = `<p style="margin:0;font-size:12px;color:#64748b;">技能加载中…</p>`;
  try {
    const skill = await getSkill(skillId);
    editor.innerHTML = skillEditorHtml(skill as Record<string, unknown>, false);
    bindSkillEditorActions(plugin, skillId);
  } catch (error) {
    editor.innerHTML = `<p style="margin:0;font-size:12px;color:#dc2626;">技能加载失败：${
      escapeHtml(errorMessage(error))
    }</p>`;
  }
};

const bindSkillListActions = (plugin: MergedPlugin) => {
  const list = document.getElementById("plugin-skill-list");
  if (!list) return;
  list.querySelectorAll<HTMLElement>("[data-skill-edit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.skillEdit;
      if (id) void openSkillEditor(plugin, id);
    });
  });
  list.querySelectorAll<HTMLElement>("[data-skill-delete]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.skillDelete;
      if (!id) return;
      btn.classList.add("disabled");
      try {
        await deleteSkill(id);
        await loadSkills(plugin);
      } catch (error) {
        btn.classList.remove("disabled");
        await showAlert("删除失败", errorMessage(error));
      }
    });
  });
};

const openSettingsDrawer = async (
  plugin: MergedPlugin,
  refresh: () => Promise<void>,
) => {
  const popup = document.getElementById("popup");
  if (!popup) return;
  closeSettingsDrawer();
  drawerPlugin = plugin;
  popup.innerHTML = drawerHtml(plugin);

  const dialog = popup.querySelector("dialog.vg-drawers") as HTMLDialogElement | null;
  dialog?.addEventListener("click", (event) => {
    if (event.target === dialog) closeSettingsDrawer();
  });
  dialog?.addEventListener("close", () => {
    if (popup.querySelector("dialog.vg-drawers") === dialog) {
      drawerPlugin = null;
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
        msg.style.color = "#dc2626";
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
        msg.style.color = "#64748b";
      }
      await refresh();
    } catch (error) {
      if (msg) {
        msg.textContent = `保存失败：${errorMessage(error)}`;
        msg.style.color = "#dc2626";
      }
    } finally {
      save.classList.remove("disabled");
    }
  });

  document.getElementById("plugin-skill-add")?.addEventListener("click", () => {
    if (drawerPlugin) void openSkillEditor(drawerPlugin);
  });

  await loadSkills(plugin);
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
        await showAlert("操作失败", errorMessage(error));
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
