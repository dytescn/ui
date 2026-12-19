// src/route/workspace_list.ts
import {
  workspace_add_source_tpl,
  workspace_design_card_tpl,
  workspace_dir_rule_tpl,
  workspace_screen_picker_list_tpl,
  workspace_screen_picker_tpl,
  workspace_version_list_tpl,
  workspace_versions_drawer_tpl,
} from "../templates.ts";
import {
  createDesignDirRule,
  deleteDesignFileByUuid,
  designDirMatch,
  getDesignFilesByProject,
  importDesign,
  openDesignFile,
} from "../apis/designFiles.ts";
import {
  deleteDesignVersion,
  deleteDesignVersionObject,
  getDesignVersionHistory,
  getDesignVersionObjectsByDesign,
  getDesignVersionObjectsByProject,
  getDesignVersionsByDesign,
} from "../apis/designVersions.ts";
import { insertDesignFileLog } from "../apis/designFileLogs.ts";
import { getDesignIconByType } from "../templates.ts";
import { getAllDesignTypes } from "../apis/designTypes.ts";
import { listScreenWorkDirs, upgradeScreenDesign } from "../apis/screenFiles.ts";
import { navigate } from "../utils/nav.ts";
import { pickSystemDir, pickSystemFile } from "../apis/sysinfo_dialog.ts";
import {
  tpl_dialog_confirm,
  tpl_dialog_form,
  tpl_page_empty,
  tpl_page_error,
} from "@funxdata/template/uicomps";
import type { Tpl } from "@funxdata/pages/tplstype";

const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

// ---------- 渲染设计文件列表 ----------
async function renderDesignFiles(container: HTMLElement, projectUid: string) {
  try {
    const [designfiles, designTypes] = await Promise.all([
      getDesignFilesByProject(projectUid),
      getAllDesignTypes().catch(() => []),
    ]);
    if (!designfiles || designfiles.length === 0) {
      container.innerHTML = await TplToHtml.renderString(tpl_page_empty, {
        empty: { title: "暂无设计文件", description: "添加文件后会显示在这里" },
      });
      return;
    }
    const iconByType = new Map<string, string>();
    const typeNameByUid = new Map<string, string>();
    for (const type of designTypes as any[]) {
      if (type?.uuid) {
        iconByType.set(String(type.uuid), String(type.icon || ""));
        typeNameByUid.set(String(type.uuid), String(type.type_name || ""));
      }
    }
    const processedFiles = designfiles.map((file: any) => {
      // 设计类型 icon 优先（screen -> digitalscreen、ArtCraft -> 软件角标），否则按扩展名匹配
      const typeIcon = file.type_uid
        ? iconByType.get(String(file.type_uid)) || ""
        : "";
      const svg = getDesignIconByType(typeIcon, file.name);
      // 注意：不需要转义为 data URI，直接使用 SVG 字符串
      return {
        ...file,
        design_type_name: file.type_uid
          ? typeNameByUid.get(String(file.type_uid)) || ""
          : "",
        icon_svg: svg, // 直接放 SVG 字符串
        updated_at_display: file.updated_at
          ? new Date(file.updated_at.replace(" ", "T")).toLocaleString("zh-CN", {
              month: "2-digit",
              day: "2-digit",
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
            })
          : "",
      };
    });
    container.innerHTML = TplToHtml.renderString(workspace_design_card_tpl, {
      designfiles: processedFiles,
    });
  } catch (error) {
    console.error("加载设计文件失败:", error);
    container.innerHTML = await TplToHtml.renderString(tpl_page_error, {
      title: "加载失败",
      description: "请刷新重试",
    });
  }
}

// ---------- 版本抽屉 ----------
interface VersionDrawerState {
  projectUid: string;
  designUid?: string;
}

let versionDrawerState: VersionDrawerState | null = null;

function isVersionsDrawerOpen(): boolean {
  return !!document.querySelector('[data-workspace-drawer="versions"]');
}

async function loadVersionHistory() {
  const body = document.getElementById("workspace_versions_body");
  if (!body || !versionDrawerState) return;
  const { projectUid, designUid } = versionDrawerState;
  body.innerHTML = `<p style="color:#64748b;font-size:13px;">版本加载中…</p>`;
  try {
    const [versions, objects] = await Promise.all([
      getDesignVersionHistory(projectUid, designUid),
      getDesignVersionObjectsByProject(projectUid).catch(() => []),
    ]);
    const objectByVersion = new Map<string, any>(
      objects.map((item: any) => [item.version_uuid, item]),
    );
    const rows = versions.map((v: any) => ({
      ...v,
      version_object: objectByVersion.get(v.uuid) ?? null,
    }));
    body.innerHTML = await TplToHtml.renderString(workspace_version_list_tpl, {
      versions: rows,
    });
  } catch (error) {
    console.error("加载版本历史失败:", error);
    body.innerHTML = `<p style="color:#dc2626;font-size:13px;">版本加载失败，请重试</p>`;
  }
}

async function openVersionsDrawer(projectUid: string, designUid?: string) {
  versionDrawerState = { projectUid, designUid };
  const root = document.getElementById("workspace_versions_root") ??
    document.body;
  if (!isVersionsDrawerOpen()) {
    root.innerHTML = await TplToHtml.renderString(workspace_versions_drawer_tpl, {});
    const dialog = root.querySelector("dialog.vg-drawers") as HTMLDialogElement | null;
    dialog?.addEventListener("click", (event) => {
      if (event.target === dialog) closeVersionsDrawer();
    });
    dialog?.addEventListener("close", () => {
      versionDrawerState = null;
      if (root.querySelector("dialog.vg-drawers") === dialog) root.innerHTML = "";
    });
    root.querySelectorAll("[data-drawer-close]").forEach((node) => {
      node.addEventListener("click", () => closeVersionsDrawer());
    });
    root.querySelector('[data-versions-action="refresh"]')?.addEventListener(
      "click",
      () => loadVersionHistory(),
    );
    if (dialog) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }
  }
  await loadVersionHistory();
}

function closeVersionsDrawer() {
  versionDrawerState = null;
  const root = document.getElementById("workspace_versions_root");
  const dialog = root?.querySelector("dialog.vg-drawers") as HTMLDialogElement | null;
  if (dialog?.open) dialog.close();
  if (root) root.innerHTML = "";
  else document.querySelector('[data-workspace-drawer="versions"]')?.remove();
}

// ---------- 添加大屏文件（screen 工作目录选择抽屉） ----------
let screenPickerProjectUid: string | null = null;
let screenPickerItems: any[] = [];

function isScreenPickerOpen(): boolean {
  return !!document.querySelector('[data-workspace-drawer="screen-picker"]');
}

async function loadScreenPicker() {
  const body = document.getElementById("workspace_screen_picker_body");
  if (!body) return;
  body.innerHTML = `<p style="color:#64748b;font-size:13px;">大屏工作目录加载中…</p>`;
  try {
    const list = await listScreenWorkDirs();
    screenPickerItems = list;
    body.innerHTML = await TplToHtml.renderString(workspace_screen_picker_list_tpl, {
      screens: list.map((item, index) => ({ ...item, index })),
    });
    body.onclick = async (event) => {
      const target = event.target as HTMLElement | null;
      const button = target?.closest(
        '[data-screen-picker-action="register"]',
      ) as HTMLButtonElement | null;
      if (!button) return;
      const index = Number(button.getAttribute("data-screen-index") ?? "-1");
      const item = screenPickerItems[index];
      if (!item || !screenPickerProjectUid) return;
      const projectUid = screenPickerProjectUid;
      const name = item.file_name || item.design_name ||
        (item.project ? String(item.project).replace(/_web$/, "") : item.stem);
      button.disabled = true;
      try {
        await upgradeScreenDesign({
          workDir: item.work_dir,
          name,
          project: item.project || undefined,
          projectUid,
          register: true,
          action: "register",
          logs: "注册 screen 设计文件",
        });
        closeScreenPicker();
        const container = document.getElementById("design-files");
        if (container) await renderDesignFiles(container, projectUid);
      } catch (error: any) {
        console.error("添加大屏文件失败:", error);
        button.disabled = false;
        await showConfirm(`添加大屏文件失败: ${error?.message || error}`, "错误");
      }
    };
  } catch (error) {
    console.error("加载大屏工作目录失败:", error);
    body.innerHTML =
      `<p style="color:#dc2626;font-size:13px;">加载大屏工作目录失败，请确认 workspace_lib 已更新</p>`;
  }
}

async function openScreenPicker(projectUid: string) {
  screenPickerProjectUid = projectUid;
  if (!isScreenPickerOpen()) {
    const host = document.createElement("div");
    host.id = "workspace_screen_picker_root";
    document.body.appendChild(host);
    host.innerHTML = await TplToHtml.renderString(workspace_screen_picker_tpl, {});
    const dialog = host.querySelector("dialog.vg-drawers") as HTMLDialogElement | null;
    dialog?.addEventListener("click", (event) => {
      if (event.target === dialog) closeScreenPicker();
    });
    dialog?.addEventListener("close", () => {
      if (document.getElementById("workspace_screen_picker_root") === host) host.remove();
      screenPickerProjectUid = null;
    });
    host.querySelectorAll("[data-drawer-close]").forEach((node) => {
      node.addEventListener("click", () => closeScreenPicker());
    });
    host.querySelector('[data-screen-picker-action="refresh"]')?.addEventListener(
      "click",
      () => loadScreenPicker(),
    );
    if (dialog) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }
  }
  await loadScreenPicker();
}

function closeScreenPicker() {
  screenPickerProjectUid = null;
  const host = document.getElementById("workspace_screen_picker_root");
  const dialog = host?.querySelector("dialog.vg-drawers") as HTMLDialogElement | null;
  if (dialog?.open) dialog.close();
  if (host) host.remove();
}

// ---------- 主入口 ----------
export const workspace_list = async (projectUid: string) => {
  const container = document.getElementById("design-files");
  if (!container) return;

  const addBtn = document.querySelector(
    '[data-action="design_file_add"]',
  ) as HTMLElement | null;
  addBtn?.addEventListener("click", () => designfile_add(projectUid));

  const screenAddBtn = document.querySelector(
    '[data-action="screen_file_add"]',
  ) as HTMLElement | null;
  screenAddBtn?.addEventListener("click", () => openScreenPicker(projectUid));

  // 卡片操作：查看版本 / 展开操作菜单 / 删除文件
  container.onclick = async (event) => {
    const target = event.target as HTMLElement | null;
    const actionEl = target?.closest("[data-action]") as HTMLElement | null;
    if (!actionEl) return;
    const action = actionEl.getAttribute("data-action") || "";
    const card = actionEl.closest(".tpl-card") as HTMLElement | null;
    const designUid = card?.getAttribute("data-uuid") || undefined;

    if (action === "openFile") {
      // 卡片内操作栏（版本 / 更多菜单）不触发打开文件
      if (target?.closest(".tpl-card-tools")) return;
      const designName = card?.getAttribute("data-name") ||
        card?.querySelector(".tpl-card-name")?.textContent?.trim() ||
        "文件";
      const typeName = card?.getAttribute("data-type-name") || "";
      if (designUid) await openDesignFileAndChat(designUid, designName, typeName);
      return;
    }

    if (action === "cardMenu") {
      event.stopPropagation();
      const menu = card?.querySelector('[data-role="card-menu"]') as HTMLElement | null;
      const willOpen = !!menu && menu.hidden;
      closeCardMenus();
      if (menu && willOpen) {
        menu.hidden = false;
        actionEl.setAttribute("aria-expanded", "true");
      }
      return;
    }

    if (action === "viewSteps") {
      closeCardMenus();
      openVersionsDrawer(projectUid, designUid);
      return;
    }

    if (action === "deleteFile") {
      closeCardMenus();
      if (!designUid) return;
      const designName = card?.getAttribute("data-name") ||
        card?.querySelector(".tpl-card-name")?.textContent?.trim() ||
        "文件";
      const confirmed = await showConfirm(
        "确定要删除该文件吗？删除后文件与版本记录将不可恢复。",
        "删除文件",
      );
      if (!confirmed) return;
      try {
        // 文件变动日志：按文件 uuid 关联，保留删除记录（不随文件一起删除）。
        try {
          await insertDesignFileLog({
            design_uid: designUid,
            project_uid: projectUid,
            action: "delete",
            content: `删除设计文件 ${designName}`,
          });
        } catch (logError) {
          console.warn("写入文件变动日志失败:", logError);
        }
        const [versions, objects] = await Promise.all([
          getDesignVersionsByDesign(designUid),
          getDesignVersionObjectsByDesign(designUid),
        ]);
        await Promise.all(objects.map((item: any) => deleteDesignVersionObject(item.id)));
        await Promise.all(versions.map((v: any) => deleteDesignVersion(v.id)));
        await deleteDesignFileByUuid(designUid);
        await renderDesignFiles(container, projectUid);
      } catch (error: any) {
        console.error("删除设计文件失败:", error);
        await showConfirm(`删除失败: ${error?.message || error}`, "错误");
      }
    }
  };

  // 点击页面其他区域时收起卡片操作菜单
  if (!cardMenuCloseBound) {
    cardMenuCloseBound = true;
    document.addEventListener("click", (event) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest('[data-action="cardMenu"]')) closeCardMenus();
    });
  }

  await renderDesignFiles(container, projectUid);
};

let cardMenuCloseBound = false;
let openingDesign = false;

/** 通过 chatllm 按文件名查找已为该设计文件创建的 AI 对话。 */
async function findDesignDialogue(designName: string): Promise<{ id?: string } | null> {
  try {
    const res = await fetch("/chatllm", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "FFI-Symbol": "dialogue_list",
      },
      body: JSON.stringify({ keyword: designName, page: 1, page_size: 50 }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const list = Array.isArray(data?.data?.list) ? data.data.list : [];
    if (list.length === 0) return null;
    const expected = `开始编辑 ${designName} 文件了。`;
    // deno-lint-ignore no-explicit-any
    const exact = list.find((item: any) => item?.title === expected);
    return exact ?? list[0];
  } catch (error) {
    console.warn("查找对应 AI 对话失败:", error);
    return null;
  }
}

/** 点击文件卡片：打开对应软件 → 用文件 fuid 作对话 uuid（文件 ↔ 对话一对一）并发送「开始编辑 xx 文件了。」 */
async function openDesignFileAndChat(designUid: string, designName: string, typeName = "") {
  if (openingDesign) return;
  openingDesign = true;
  let opened: any = null;
  try {
    opened = await openDesignFile(designUid);
  } catch (error: any) {
    console.error("打开设计文件失败:", error);
    openingDesign = false;
    await showConfirm(`打开文件失败: ${error?.message || error}`, "错误");
    return;
  } finally {
    openingDesign = false;
  }

  const message = `开始编辑 ${designName} 文件了。`;

  // 文件 ↔ 对话一对一：对话 uuid 直接使用设计文件的 fuid（ostfil 存储 uuid）。
  // 对话不存在时 chatllm 会以该 uuid 新建可见对话（show_status=1），已存在则续聊。
  const fuid = String(opened?.fuid ?? "").trim();
  if (fuid) {
    navigate(
      `/chat?uid=${encodeURIComponent(fuid)}&autoSend=${encodeURIComponent(message)}`,
    );
    return;
  }

  // 没有 fuid 的设计文件（screen 工作目录等）：沿用按文件名匹配/新建对话。
  const dialogue = await findDesignDialogue(designName);
  if (dialogue?.id) {
    // 已有对应对话：重新打开该对话并继续发送编辑指令。
    navigate(
      `/chat?uid=${encodeURIComponent(dialogue.id)}&autoSend=${encodeURIComponent(message)}`,
    );
  } else {
    // 还没有对应对话：新建对话并自动发送编辑指令。
    navigate(`/chat?autoSend=${encodeURIComponent(message)}`);
  }
}

function closeCardMenus() {
  document.querySelectorAll('[data-role="card-menu"]').forEach((node) => {
    (node as HTMLElement).hidden = true;
  });
  document.querySelectorAll('[data-action="cardMenu"]').forEach((node) => {
    node.setAttribute("aria-expanded", "false");
  });
}

// ---------- 添加文件：调 sysinfo 选择本机文件 / 目录，并导入到当前项目 ----------
async function showAddSourceDialog(): Promise<"file" | "dir" | null> {
  const wrapper = document.createElement("div");
  wrapper.innerHTML = await TplToHtml.renderString(workspace_add_source_tpl, {});
  const dialogBox = wrapper.firstElementChild as HTMLElement | null;
  if (!dialogBox) return null;
  document.body.appendChild(dialogBox);
  return new Promise((resolve) => {
    const close = (result: "file" | "dir" | null) => {
      dialogBox.remove();
      resolve(result);
    };
    dialogBox.querySelectorAll("[data-add-source-action]").forEach((node) => {
      node.addEventListener("click", () => {
        const action = (node as HTMLElement).getAttribute(
          "data-add-source-action",
        );
        close(action === "file" ? "file" : action === "dir" ? "dir" : null);
      });
    });
  });
}

interface DirRuleResult {
  type_uid: string;
  type_name: string;
  rule_type: string;
  pattern: string;
}

/** 根据目录名推断默认规则：有扩展名后缀（如 .screen）用后缀规则，否则用路径规则。 */
function defaultDirRule(path: string): { ruleType: string; pattern: string } {
  const normalized = path.replace(/[\\/]+$/, "");
  const base = normalized.split(/[\\/]/).pop() || normalized;
  const dot = base.lastIndexOf(".");
  if (dot > 0 && dot < base.length - 1) {
    return { ruleType: "suffix", pattern: base.slice(dot).toLowerCase() };
  }
  return { ruleType: "path", pattern: normalized || path };
}

async function showDirRuleDialog(path: string): Promise<DirRuleResult | null> {
  let types: any[] = [];
  try {
    types = await getAllDesignTypes();
  } catch (error) {
    console.warn("加载设计类型失败:", error);
  }
  types = (types || []).filter((t: any) => t && t.uuid && t.type_name);
  if (types.length === 0) {
    await showConfirm("暂无可用的设计类型，请先配置 design_types", "提示");
    return null;
  }
  const defaults = defaultDirRule(path);
  const wrapper = document.createElement("div");
  wrapper.innerHTML = await TplToHtml.renderString(workspace_dir_rule_tpl, {
    path,
    types,
    ruleType: defaults.ruleType,
    pattern: defaults.pattern,
  });
  const dialogBox = wrapper.firstElementChild as HTMLElement | null;
  if (!dialogBox) return null;
  document.body.appendChild(dialogBox);

  const typeSelect = dialogBox.querySelector(
    '[data-rule-field="type"]',
  ) as HTMLSelectElement | null;
  const ruleTypeSelect = dialogBox.querySelector(
    '[data-rule-field="rule_type"]',
  ) as HTMLSelectElement | null;
  const patternInput = dialogBox.querySelector(
    '[data-rule-field="pattern"]',
  ) as HTMLInputElement | null;

  ruleTypeSelect?.addEventListener("change", () => {
    if (!patternInput) return;
    if (ruleTypeSelect.value === "path") {
      patternInput.value = path;
    } else if (ruleTypeSelect.value === "suffix") {
      patternInput.value = defaults.pattern.startsWith(".")
        ? defaults.pattern
        : ".screen";
    } else if (ruleTypeSelect.value === "has_file") {
      patternInput.value = "screen.json";
    }
  });

  return new Promise((resolve) => {
    const close = (result: DirRuleResult | null) => {
      dialogBox.remove();
      resolve(result);
    };
    dialogBox.querySelector('[data-dir-rule-action="confirm"]')?.addEventListener(
      "click",
      () => {
        const option = typeSelect?.selectedOptions?.[0];
        const typeUid = typeSelect?.value || "";
        const typeName = option?.getAttribute("data-type-name") ||
          option?.textContent?.trim() || "";
        const ruleType = ruleTypeSelect?.value || "path";
        const pattern = (patternInput?.value || "").trim();
        if (!typeUid && !typeName) return;
        if (!pattern) return;
        close({
          type_uid: typeUid,
          type_name: typeName,
          rule_type: ruleType,
          pattern,
        });
      },
    );
    dialogBox.querySelector('[data-dir-rule-action="cancel"]')?.addEventListener(
      "click",
      () => close(null),
    );
  });
}

async function importDesignPath(
  projectUid: string,
  path: string,
  source: "file" | "dir",
) {
  if (source === "dir") {
    const matched = await designDirMatch(path);
    if (!matched?.matched) {
      const rule = await showDirRuleDialog(path);
      if (!rule) return null;
      await createDesignDirRule({
        type_uid: rule.type_uid,
        type_name: rule.type_name,
        rule_type: rule.rule_type,
        pattern: rule.pattern,
      });
    }
  }
  const result = await importDesign({ projectUid, path });
  const container = document.getElementById("design-files");
  if (container) await renderDesignFiles(container, projectUid);
  return result;
}

// ---------- 点击“添加文件” ----------
const designfile_add = async (projectUid: string) => {
  const source = await showAddSourceDialog();
  if (!source) return;
  try {
    const path = source === "file"
      ? await pickSystemFile()
      : await pickSystemDir();
    if (!path) return; // 用户取消选择
    await importDesignPath(projectUid, path, source);
  // deno-lint-ignore no-explicit-any
  } catch (error: any) {
    console.error("添加文件失败:", error);
    await showConfirm(`添加文件失败: ${error?.message || error}`, "错误");
  }
};

// ---------- 增强的 showInputDialog（备用方案） ----------
function showInputDialog(
  message: string,
  title: string = "输入",
  defaultValue: string = ""
): Promise<string | null> {
  return new Promise((resolve) => {
    const container = document.getElementById("popup");
    if (!container) {
      console.warn("未找到 #popup，使用原生 prompt");
      const result = prompt(`${title}: ${message}`, defaultValue);
      resolve(result !== null ? result.trim() || null : null);
      return;
    }
    container.innerHTML = TplToHtml.renderString(tpl_dialog_form, {
      title,
      fields: [{
        name: "value",
        label: title,
        placeholder: message,
        value: defaultValue,
      }],
    });
    const input = container.querySelector(
      '[data-field="value"] input',
    ) as HTMLInputElement;
    const confirmBtn = container.querySelector(
      '[data-dialog-action="confirm"]',
    ) as HTMLElement;
    const cancelBtn = container.querySelector(
      '[data-dialog-action="cancel"]',
    ) as HTMLElement;

    const cleanup = () => {
      confirmBtn?.removeEventListener("click", onConfirm);
      cancelBtn?.removeEventListener("click", onCancel);
      container.innerHTML = "";
    };
    const onConfirm = () => {
      const val = input ? input.value.trim() : "";
      cleanup();
      resolve(val || null);
    };
    const onCancel = () => {
      cleanup();
      resolve(null);
    };
    confirmBtn?.addEventListener("click", onConfirm);
    cancelBtn?.addEventListener("click", onCancel);
  });
}

// 同样增强 showConfirm
function showConfirm(message: string, title: string = "提示"): Promise<boolean> {
  return new Promise((resolve) => {
    const container = document.getElementById("popup");
    if (!container) {
      console.warn("未找到 #popup,使用原生 confirm");
      resolve(confirm(`${title}: ${message}`));
      return;
    }
    container.innerHTML = TplToHtml.renderString(tpl_dialog_confirm, {
      title,
      message,
      danger: true,
    });
    const confirmBtn = container.querySelector(
      '[data-dialog-action="confirm"]',
    ) as HTMLElement;
    const cancelBtn = container.querySelector(
      '[data-dialog-action="cancel"]',
    ) as HTMLElement;
    const cleanup = () => {
      confirmBtn?.removeEventListener("click", onConfirm);
      cancelBtn?.removeEventListener("click", onCancel);
      container.innerHTML = "";
    };
    const onConfirm = () => { cleanup(); resolve(true); };
    const onCancel = () => { cleanup(); resolve(false); };
    confirmBtn?.addEventListener("click", onConfirm);
    cancelBtn?.addEventListener("click", onCancel);
  });
}



