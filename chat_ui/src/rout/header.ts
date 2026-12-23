// rout/header.ts
import { tpl_chat_header_bar as header_tpl } from "@funxdata/template/uicomps";
import { getSessionById, updateSession } from "../apis/sessions.ts";
import { reload_slidebar } from "./slidebar.ts";
import { showAlert } from "../utils/dialog.ts";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

let currentUid = "";
let eventsBound = false;
let refreshToken = 0;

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
}

const refreshHeader = async () => {
  const uid = currentUid;
  const token = ++refreshToken;
  const archiveBtn = archiveButton();
  if (!uid) {
    applyTitle("新对话");
    updateArchiveButtonUI(archiveBtn, false);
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
};

export const header_init = async (uid: string): Promise<void> => {
  const node = headerNode();
  if (!node) return;

  currentUid = uid;
  node.innerHTML = TplToHtml.renderString(header_tpl, {
    title: uid ? "加载中..." : "新对话",
  });
  bindHeaderEvents(node);
  await refreshHeader();
};

/** 页内切换会话时刷新标题与归档状态（不重建整个顶栏）。 */
export const header_set_session = async (uid: string): Promise<void> => {
  currentUid = uid.trim();
  applyTitle(currentUid ? "加载中..." : "新对话");
  updateArchiveButtonUI(archiveButton(), false);
  await refreshHeader();
};

const bindHeaderEvents = (container: HTMLElement) => {
  if (eventsBound) return;
  eventsBound = true;

  // 侧边栏折叠：按钮固定在「新对话」标题前，点击切换整个会话侧栏的显示/隐藏
  const sidebar = document.getElementById("chat-slidebar");
  if (sidebar) {
    const toggleBtn = container.querySelector("#chat-sidebar-toggle") as HTMLButtonElement | null;

    const syncToggle = () => {
      const visible = sidebar.style.display !== "none";
      if (!toggleBtn) return;
      const label = visible ? "隐藏侧栏" : "显示侧栏";
      toggleBtn.setAttribute("aria-label", label);
      toggleBtn.title = label;
      const icon = toggleBtn.querySelector("i");
      if (icon) {
        icon.className = `vg-icon ${visible ? "icon-layout-left" : "icon-layout-right"}`;
      }
    };

    const setSidebarVisible = (visible: boolean) => {
      sidebar.style.display = visible ? "" : "none";
      syncToggle();
    };

    if (toggleBtn) {
      toggleBtn.onclick = () => setSidebarVisible(sidebar.style.display === "none");
    }
    setSidebarVisible(sidebar.style.display !== "none");
  }

  // 标题编辑
  const titleSpan = container.querySelector("#chat-header-title") as HTMLElement | null;
  if (titleSpan) {
    titleSpan.addEventListener("click", () => {
      if (!currentUid) return;
      startTitleEdit(titleSpan, currentUid);
    });
  }

  // 归档按钮
  const archiveBtn = container.querySelector("#chat-header-archive-btn") as HTMLButtonElement | null;
  if (archiveBtn) {
    updateArchiveButtonUI(archiveBtn, false);

    archiveBtn.addEventListener("click", async () => {
      const uid = currentUid;
      if (!uid) return; // 新对话不可归档

      // 切换归档状态
      const currentState = archiveBtn.dataset.archived === "true";
      const newState = !currentState;

      try {
        await updateSession(uid, { is_archived: newState });
        updateArchiveButtonUI(archiveBtn, newState);
        // 刷新侧边栏列表，使归档/取消归档立即反映
        void reload_slidebar();
      } catch (error) {
        console.error("[header_init] 归档操作失败:", error);
        await showAlert("归档失败", "请重试");
      }
    });
  }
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
  input.className = "vg-input input-size-sm";
  input.style.width = "100%";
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
