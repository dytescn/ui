// rout/header.ts
import { header_tpl } from "../templates.ts";
import { getSessionById, updateSession } from "../apis/sessions.ts";
import { init_slidebar } from "./slidebar.ts";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

export const header_init = async (uid: string) => {
  const chat_header_node = document.getElementById("chat-header") as HTMLElement;
  if (!chat_header_node) return;

  // 默认标题
  let title = uid ? "加载中..." : "新对话";
  let isArchived = false;

  // 初次渲染
  chat_header_node.innerHTML = TplToHtml.renderString(header_tpl, { title });

  // 获取会话信息（如果有 uid）
  if (uid) {
    try {
      const session = await getSessionById(uid);
      if (session) {
        title = session.title || "未命名会话";
        isArchived = session.is_archived === 1;
        // 重新渲染
        chat_header_node.innerHTML = TplToHtml.renderString(header_tpl, { title });
      }
    } catch (error) {
      console.error("[header_init] 获取会话标题失败:", error);
      chat_header_node.innerHTML = TplToHtml.renderString(header_tpl, { title: "未命名会话" });
    }
  }

  // 绑定事件
  bindHeaderEvents(chat_header_node, uid, isArchived);
};

function bindHeaderEvents(container: HTMLElement, uid: string, initialArchived: boolean) {
  // 侧边栏折叠：按钮固定在会话侧栏顶部，点击切换侧栏展开/收起
  const sidebar = document.getElementById("chat-slidebar");
  if (sidebar) {
    const toggleBtn = document.getElementById("chat-sidebar-toggle") as HTMLButtonElement | null;
    const titleEl = document.getElementById("chat-sidebar-title") as HTMLElement | null;
    const newBtn = document.getElementById("new_chat_btn") as HTMLElement | null;
    const searchEl = document.getElementById("search_chat") as HTMLElement | null;
    const infoEl = sidebar.querySelector(".chat-slidebar-info") as HTMLElement | null;

    const setCollapsed = (collapsed: boolean) => {
      sidebar.classList.toggle("is-collapsed", collapsed);
      sidebar.style.flexBasis = collapsed ? "3.5rem" : "";
      sidebar.style.width = collapsed ? "3.5rem" : "";
      [titleEl, newBtn, searchEl, infoEl].forEach((el) => {
        if (el) el.style.display = collapsed ? "none" : "";
      });
      if (toggleBtn) {
        const label = collapsed ? "展开侧栏" : "隐藏侧栏";
        toggleBtn.setAttribute("aria-label", label);
        toggleBtn.title = label;
        const icon = toggleBtn.querySelector("i");
        if (icon) {
          icon.className = `vg-icon ${collapsed ? "icon-layout-right" : "icon-layout-left"}`;
        }
      }
    };

    if (toggleBtn) {
      toggleBtn.onclick = () => setCollapsed(!sidebar.classList.contains("is-collapsed"));
    }
    setCollapsed(sidebar.classList.contains("is-collapsed"));
  }

  // 标题编辑
  const titleSpan = container.querySelector("#chat-header-title") as HTMLElement | null;
  if (titleSpan && uid) {
    titleSpan.addEventListener("click", () => {
      startTitleEdit(titleSpan, uid);
    });
  }

  // 归档按钮
  const archiveBtn = container.querySelector("#chat-header-archive-btn") as HTMLButtonElement | null;
  if (archiveBtn) {
    // 设置初始状态
    updateArchiveButtonUI(archiveBtn, initialArchived);

    archiveBtn.addEventListener("click", async () => {
      if (!uid) return; // 新对话不可归档

      // 切换归档状态
      const currentState = archiveBtn.dataset.archived === "true";
      const newState = !currentState;

      try {
        await updateSession(uid, { is_archived: newState });
        archiveBtn.dataset.archived = String(newState);
        updateArchiveButtonUI(archiveBtn, newState);
        
        // 刷新侧边栏列表，使归档/取消归档立即反映
        init_slidebar(uid);

        // 若归档了当前会话，可以可选跳转到新对话（按需启用）
        // if (newState) location.href = "/chat";
      } catch (error) {
        console.error("[header_init] 归档操作失败:", error);
        alert("归档操作失败，请重试");
      }
    });
  }
}

// 更新归档按钮状态
function updateArchiveButtonUI(btn: HTMLButtonElement, archived: boolean) {
  btn.dataset.archived = String(archived);
  btn.setAttribute("aria-label", archived ? "取消归档" : "归档");
  btn.title = archived ? "取消归档" : "归档";
}

function startTitleEdit(titleSpan: HTMLElement, uid: string) {
  // 防止重复编辑
  if (titleSpan.dataset.editing === "true") return;
  titleSpan.dataset.editing = "true";

  const currentTitle = titleSpan.textContent?.trim() || "";
  titleSpan.innerHTML = ""; // 清空容器，准备放置 input

  const input = document.createElement("input");
  input.type = "text";
  input.value = currentTitle;
  input.className =
    "vg-input input-size-sm";
  input.style.width = "100%";
  titleSpan.appendChild(input);

  // 聚焦并将光标放在末尾，而不是全选
  input.focus();
  const len = currentTitle.length;
  input.setSelectionRange(len, len); // 光标定位到末尾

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
      init_slidebar(uid);
    } catch (error) {
      console.error("[header_init] 更新标题失败:", error);
      alert("标题更新失败");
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