// rout/header.ts
import { tpl_chat_header_bar as header_tpl } from "@funxdata/template/uicomps";
import { getSessionById, updateSession } from "../apis/sessions.ts";
import { getDialogueTags, type DialogueTag } from "../apis/tags.ts";
import { reload_slidebar } from "./slidebar.ts";
import { showAlert } from "../utils/dialog.ts";
import { openTagDialog, tagChipHtml } from "../utils/tag_dialog.ts";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

let currentUid = "";
let refreshToken = 0;
let tagsToken = 0;
let currentTags: DialogueTag[] = [];

const headerNode = (): HTMLElement | null =>
  document.getElementById("chat-header") as HTMLElement | null;

const archiveButton = (): HTMLButtonElement | null =>
  document.querySelector("#chat-header-archive-btn") as HTMLButtonElement | null;

const applyTitle = (title: string) => {
  const titleSpan = document.querySelector("#chat-header-title") as HTMLElement | null;
  if (titleSpan) titleSpan.textContent = title;
};

// 更新归档按钮状态
function updateArchiveButtonUI(btn: HTMLButtonElement | null, archived: boolean) {
  if (!btn) return;
  btn.dataset.archived = String(archived);
  btn.setAttribute("aria-label", archived ? "取消归档" : "归档");
  btn.title = archived ? "取消归档" : "归档";
  const icon = btn.querySelector("i");
  if (icon) {
    icon.className = `vg-icon ${archived ? "icon-back" : "icon-archive"}`;
  }
}

const syncSidebarToggle = () => {
  const sidebar = document.getElementById("chat-slidebar");
  const toggleBtn = document.querySelector(
    "#chat-sidebar-toggle",
  ) as HTMLButtonElement | null;
  if (!sidebar || !toggleBtn) return;
  const visible = sidebar.style.display !== "none";
  const label = visible ? "隐藏侧栏" : "显示侧栏";
  toggleBtn.setAttribute("aria-label", label);
  toggleBtn.title = label;
  const icon = toggleBtn.querySelector("i");
  if (icon) {
    icon.className = `vg-icon ${visible ? "icon-layout-left" : "icon-layout-right"}`;
  }
};

/** 顶栏中会话标签容器（位于标题与归档按钮之间）。 */
const ensureHeaderTagsNode = (): HTMLElement | null => {
  const header = headerNode();
  if (!header) return null;
  let node = header.querySelector<HTMLElement>("#chat-header-tags");
  if (node) return node;
  node = document.createElement("div");
  node.id = "chat-header-tags";
  node.className = "flex items-center gap-1 flex-wrap";
  const archiveBtn = header.querySelector("#chat-header-archive-btn");
  if (archiveBtn) archiveBtn.insertAdjacentElement("beforebegin", node);
  else header.appendChild(node);
  return node;
};

const renderHeaderTags = () => {
  const node = ensureHeaderTagsNode();
  if (!node) return;
  const chips = currentTags
    .map((tag) => tagChipHtml(tag, { small: true }))
    .join("");
  node.innerHTML = `${chips}<button class="vg-btn btn-size-xs" type="button" id="chat-header-tag-add" title="管理标签" aria-label="管理标签"><i class="vg-icon icon-plus mr-4" aria-hidden="true"></i>标签</button>`;
};

/** 加载当前会话标签并渲染到顶栏。 */
const refreshHeaderTags = async () => {
  const uid = currentUid;
  const token = ++tagsToken;
  if (!uid) {
    currentTags = [];
    renderHeaderTags();
    return;
  }
  let tags: DialogueTag[] = [];
  try {
    tags = await getDialogueTags(uid);
  } catch (error) {
    console.warn("[header] 读取会话标签失败:", error);
    tags = [];
  }
  if (token !== tagsToken || uid !== currentUid) return;
  currentTags = tags;
  renderHeaderTags();
};

const refreshHeader = async () => {
  const uid = currentUid;
  const token = ++refreshToken;
  const archiveBtn = archiveButton();
  if (!uid) {
    applyTitle("新对话");
    updateArchiveButtonUI(archiveBtn, false);
    currentTags = [];
    renderHeaderTags();
    return;
  }
  try {
    const session = await getSessionById(uid);
    if (token !== refreshToken || uid !== currentUid) return;
    if (session) {
      applyTitle(session.title || "未命名会话");
      updateArchiveButtonUI(archiveBtn, session.is_archived === 1);
    } else {
      applyTitle("未命名会话");
      updateArchiveButtonUI(archiveBtn, false);
    }
  } catch (error) {
    if (token !== refreshToken || uid !== currentUid) return;
    console.error("[header_init] 获取会话标题失败:", error);
    applyTitle("未命名会话");
  }
  await refreshHeaderTags();
};

export const header_init = async (uid: string): Promise<void> => {
  const node = headerNode();
  if (!node) return;

  currentUid = uid;
  node.innerHTML = TplToHtml.renderString(header_tpl, {
    title: uid ? "加载中..." : "新对话",
  });
  // 每次渲染重建的 DOM 使用容器级事件委托绑定，反复进入页面也不会失效。
  bindHeaderEvents(node);
  syncSidebarToggle();
  updateArchiveButtonUI(archiveButton(), false);
  renderHeaderTags();
  await refreshHeader();
};

/** 页内切换会话时刷新标题、归档状态与标签（不重建整个顶栏）。 */
export const header_set_session = async (uid: string): Promise<void> => {
  currentUid = uid.trim();
  applyTitle(currentUid ? "加载中..." : "新对话");
  updateArchiveButtonUI(archiveButton(), false);
  currentTags = [];
  renderHeaderTags();
  await refreshHeader();
};

const toggleArchive = async (btn: HTMLButtonElement | null) => {
  const uid = currentUid;
  if (!uid) return; // 新对话不可归档
  if (btn?.dataset.busy === "1") return;
  if (btn) {
    btn.dataset.busy = "1";
    btn.disabled = true;
  }
  const currentState = btn?.dataset.archived === "true";
  const newState = !currentState;
  try {
    await updateSession(uid, { is_archived: newState });
    updateArchiveButtonUI(btn, newState);
    // 刷新侧边栏列表（当前视图为普通 / 已归档），使归档状态立即反映。
    await reload_slidebar();
  } catch (error) {
    console.error("[header] 归档操作失败:", error);
    await showAlert("归档失败", "请重试");
  } finally {
    if (btn) {
      delete btn.dataset.busy;
      btn.disabled = false;
    }
  }
};

const openTagsEditor = async () => {
  const uid = currentUid;
  if (!uid) return;
  const result = await openTagDialog(
    uid,
    currentTags.map((tag) => tag.id),
  );
  if (!result.confirmed) return;
  currentTags = result.tags;
  renderHeaderTags();
  void reload_slidebar();
};

const bindHeaderEvents = (container: HTMLElement) => {
  if (container.dataset.headerBound === "1") return;
  container.dataset.headerBound = "1";

  container.addEventListener("click", async (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;

    // 侧边栏折叠：按钮固定在「新对话」标题前，点击切换整个会话侧栏的显示/隐藏
    const toggleBtn = target.closest("#chat-sidebar-toggle");
    if (toggleBtn) {
      const sidebar = document.getElementById("chat-slidebar");
      if (sidebar) {
        sidebar.style.display = sidebar.style.display === "none" ? "" : "none";
        syncSidebarToggle();
      }
      return;
    }

    // 标题编辑
    if (target.closest("#chat-header-title")) {
      const titleSpan = container.querySelector("#chat-header-title") as HTMLElement | null;
      if (titleSpan && currentUid) startTitleEdit(titleSpan, currentUid);
      return;
    }

    // 归档 / 取消归档
    if (target.closest("#chat-header-archive-btn")) {
      await toggleArchive(archiveButton());
      return;
    }

    // 会话标签编辑（点击标签或「标签」按钮）
    if (target.closest("#chat-header-tag-add") || target.closest(".chat-header-tag-chip")) {
      await openTagsEditor();
      return;
    }
  });
};

function startTitleEdit(titleSpan: HTMLElement, uid: string) {
  // 防止重复编辑
  if (titleSpan.dataset.editing === "true") return;
  titleSpan.dataset.editing = "true";

  const currentTitle = titleSpan.textContent?.trim() || "";
  titleSpan.innerHTML = ""; // 清空容器，准备放置 input

  const input = document.createElement("input");
  input.type = "text";
  input.value = currentTitle;
  input.className = "vg-input input-size-sm chat-title-input";
  titleSpan.appendChild(input);

  // 聚焦并将光标放在末尾，而不是全选
  input.focus();
  const len = currentTitle.length;
  input.setSelectionRange(len, len);

  let finished = false;

  const cleanup = () => {
    delete titleSpan.dataset.editing;
  };

  const save = async () => {
    if (finished) return;
    finished = true;
    const newTitle = input.value.trim() || currentTitle;
    // 恢复显示
    titleSpan.textContent = newTitle;
    cleanup();

    try {
      await updateSession(uid, { title: newTitle });
      // 刷新侧边栏标题
      void reload_slidebar();
    } catch (error) {
      console.error("[header_init] 更新标题失败:", error);
      await showAlert("标题更新失败", "请重试");
    }
  };

  const cancel = () => {
    if (finished) return;
    finished = true;
    titleSpan.textContent = currentTitle;
    cleanup();
  };

  input.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      save();
    } else if (e.key === "Escape") {
      e.preventDefault();
      cancel();
    }
  });

  input.addEventListener("blur", save);
}
