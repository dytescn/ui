// src/route/workspace_list.ts
import {
  workspace_design_card_tpl,
  workspace_version_list_tpl,
  workspace_versions_drawer_tpl,
} from "../templates.ts";
import {
  deleteDesignFileByUuid,
  getDesignFilesByProject,
  openDesignFile,
} from "../apis/designFiles.ts";
import {
  deleteDesignVersion,
  getDesignVersionHistory,
  getDesignVersionsByDesign,
} from "../apis/designVersions.ts";
import { getDesignIconByExtension } from "../templates.ts"; // 改为扩展名匹配
import { navigate } from "../utils/nav.ts";
import {
  getCurrentDesignInfo,
  saveCurrentDesignToWorkspace,
} from "../apis/save_file.ts";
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
    const designfiles = await getDesignFilesByProject(projectUid);
    if (!designfiles || designfiles.length === 0) {
      container.innerHTML = await TplToHtml.renderString(tpl_page_empty, {
        empty: { title: "暂无设计文件", description: "添加文件后会显示在这里" },
      });
      return;
    }
    const processedFiles = designfiles.map((file: any) => {
      // 根据文件名（含扩展名）获取图标 SVG
      const svg = getDesignIconByExtension(file.name); // 使用扩展名判断
      // 注意：不需要转义为 data URI，直接使用 SVG 字符串
      return {
        ...file,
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
    const versions = await getDesignVersionHistory(projectUid, designUid);
    body.innerHTML = await TplToHtml.renderString(workspace_version_list_tpl, {
      versions,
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

// ---------- 主入口 ----------
export const workspace_list = async (projectUid: string) => {
  const container = document.getElementById("design-files");
  if (!container) return;

  const addBtn = document.querySelector(
    '[data-action="design_file_add"]',
  ) as HTMLElement | null;
  addBtn?.addEventListener("click", () => designfile_add(projectUid));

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
      if (designUid) await openDesignFileAndChat(designUid, designName);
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
      const confirmed = await showConfirm(
        "确定要删除该文件吗？删除后文件与版本记录将不可恢复。",
        "删除文件",
      );
      if (!confirmed) return;
      try {
        const versions = await getDesignVersionsByDesign(designUid);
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

/** 点击文件卡片：打开对应软件 → 新建对话并自动发送「开始编辑 xx 文件了。」 */
async function openDesignFileAndChat(designUid: string, designName: string) {
  if (openingDesign) return;
  openingDesign = true;
  try {
    await openDesignFile(designUid);
  } catch (error: any) {
    console.error("打开设计文件失败:", error);
    await showConfirm(`打开文件失败: ${error?.message || error}`, "错误");
  } finally {
    openingDesign = false;
  }
  const message = `开始编辑 ${designName} 文件了。`;
  navigate(`/chat?autoSend=${encodeURIComponent(message)}`);
}

function closeCardMenus() {
  document.querySelectorAll('[data-role="card-menu"]').forEach((node) => {
    (node as HTMLElement).hidden = true;
  });
  document.querySelectorAll('[data-action="cardMenu"]').forEach((node) => {
    node.setAttribute("aria-expanded", "false");
  });
}

// ---------- 点击“添加设计文件” ----------
const designfile_add = async (projectUid: string) => {
  console.log("设计文件添加按钮被点击");

  try {
    const info = await getCurrentDesignInfo();
    console.log("获取到的文件信息:", info);

    // 文件未保存（空路径）
    if (!info.filePath) {
      console.log("文件未保存，弹出输入框");
      const fileName = await showInputDialog("请输入文件名（不含扩展名）", "保存文件", "未命名");
      if (fileName) {
        const fullFileName = fileName.endsWith(".cdr") ? fileName : `${fileName}.cdr`;
        await saveCurrentDesignToWorkspace({ projectUid, fileName: fullFileName });
        await renderDesignFiles(document.getElementById("design-files")!, projectUid);
      }
      return;
    }

    // 文件已存在且命名规范（有 puid 和 uuid）
    if (info.puid && info.uuid) {
      console.log(`文件已存在：${info.filePath}，puid=${info.puid}，uuid=${info.uuid}`);
      // 直接保存并生成版本
      await saveCurrentDesignToWorkspace({
        projectUid,
        puid: info.puid,
        uuid: info.uuid,
      });
      // 刷新列表更新封面
      await renderDesignFiles(document.getElementById("design-files")!, projectUid);
      return;
    }

    // 文件名不规范（缺少 puid 或 uuid）
    console.log("文件名不规范，弹出输入框");
    const userFileName = await showInputDialog("请输入文件名（不含扩展名）", "保存文件", "");
    if (userFileName) {
      const fullFileName = userFileName.endsWith(".cdr") ? userFileName : `${userFileName}.cdr`;
      await saveCurrentDesignToWorkspace({ projectUid, fileName: fullFileName });
      await renderDesignFiles(document.getElementById("design-files")!, projectUid);
    }
  // deno-lint-ignore no-explicit-any
  } catch (error:any) {
    console.error("获取设计文件信息失败:", error);
    await showConfirm(`保存失败: ${error.message}`, "错误");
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
    };
    const onConfirm = () => {
      cleanup();
      const val = input ? input.value.trim() : "";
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
    };
    const onConfirm = () => { cleanup(); resolve(true); };
    const onCancel = () => { cleanup(); resolve(false); };
    confirmBtn?.addEventListener("click", onConfirm);
    cancelBtn?.addEventListener("click", onCancel);
  });
}



