// rout/slidebar.ts
import { tpl_chat_slidebar as slidebar_tpl } from "@funxdata/template/uicomps";
import { getSessions, updateSession } from "../apis/sessions.ts";
import type { Tpl } from "@funxdata/pages/tplstype";
import { getDateLabel } from "../utils/time.ts";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

const PAGE_LIMIT = 15;

/** 会话条目右键菜单（置顶 / 归档）：紧凑布局，去掉前置空白并收紧内边距。 */
const slidebar_btn_tips = `
<div class="slidebar-context-menu tpl-chat-slidebar-menu bg-background border rounded-md py-1">
  <button class="flex w-full items-center px-2 py-1 text-xs text-foreground gap-x-1" data-action="pin">
    <%= it.is_pinned ? '取消置顶' : '置顶' %>
  </button>
  <button class="flex w-full items-center px-2 py-1 text-xs text-foreground gap-x-1" data-action="archive">
    <%= it.is_archived ? '取消归档' : '归档' %>
  </button>
</div>
`;

let currentUid = "";
let allSessions: any[] = [];
let hasMore = false;
let offset = 0;
let searchQuery = "";
let eventsBound = false;

const slidebarInfoNode = (): HTMLElement | null =>
  document.querySelector(
    "#chat-slidebar .chat-slidebar-info",
  ) as HTMLElement | null;

const loadSessions = async (pageOffset: number): Promise<any[]> => {
  try {
    const result = await getSessions(false, PAGE_LIMIT, pageOffset);
    return Array.isArray(result) ? result : [];
  } catch (err) {
    console.error("[slidebar] 获取会话列表失败:", err);
    return [];
  }
};

// 渲染侧边栏
const renderSidebar = () => {
  const node = slidebarInfoNode();
  if (!node) return;

  const filteredSessions = searchQuery.trim()
    ? allSessions.filter((session) =>
      session.title?.toLowerCase().includes(searchQuery.toLowerCase())
    )
    : allSessions;

  const groupMap: Record<string, any[]> = {};
  filteredSessions.forEach((session) => {
    const label = getDateLabel(session.created_at || session.updated_at);
    if (!groupMap[label]) groupMap[label] = [];
    groupMap[label].push(session);
  });

  const order = ["今天", "昨天", "本周", "本月", "更早"];
  const groups = order
    .filter((label) => groupMap[label] && groupMap[label].length > 0)
    .map((label) => ({ label, sessions: groupMap[label] }));

  const showHasMore = searchQuery.trim() ? false : hasMore;

  const html = TplToHtml.renderString(slidebar_tpl, {
    groups,
    currentUid,
    hasMore: showHasMore,
  });
  node.innerHTML = html;

  // 会话链接保留 href 便于复制/打开新窗口；点击由 session 模块统一转为页内切换。
  node.querySelectorAll<HTMLElement>(".tpl-chat-thread-item").forEach((item) => {
    item.setAttribute("role", "button");
  });
};

const refreshSidebarUi = () => {
  // 菜单/会话切换后只更新高亮，不重新拉取列表。
  set_slidebar_active(currentUid);
};

/** 重新拉取会话列表（发送消息 / 置顶 / 归档 / 标题修改后调用）。 */
export const reload_slidebar = async (): Promise<void> => {
  const node = slidebarInfoNode();
  if (!node) return;
  offset = 0;
  const initialSessions = await loadSessions(0);
  allSessions = initialSessions;
  hasMore = initialSessions.length === PAGE_LIMIT;
  renderSidebar();
};

/** 只更新当前会话高亮，不重新渲染侧栏。 */
export const set_slidebar_active = (uid: string): void => {
  currentUid = uid.trim();
  const root = document.getElementById("chat-slidebar");
  if (!root) return;
  root.querySelectorAll<HTMLElement>("[data-thread-id]").forEach((item) => {
    const id = item.getAttribute("data-thread-id") || "";
    const active = Boolean(currentUid) && id === currentUid;
    const trigger = item.querySelector<HTMLElement>(".tpl-chat-thread-item");
    if (!trigger) return;
    trigger.classList.toggle("is-active", active);
    if (active) trigger.setAttribute("aria-current", "page");
    else trigger.removeAttribute("aria-current");
  });
};

const handleLoadMore = async () => {
  offset += PAGE_LIMIT;
  const newSessions = await loadSessions(offset);
  if (newSessions.length > 0) {
    allSessions = allSessions.concat(newSessions);
    hasMore = newSessions.length === PAGE_LIMIT;
  } else {
    hasMore = false;
  }
  renderSidebar();
};

// 显示上下文菜单（使用 fixed 定位，挂载到 body）
const showContextMenu = (anchor: HTMLElement, session: any) => {
  // 移除已有菜单
  document.querySelector(".slidebar-context-menu")?.remove();

  // 使用模板渲染菜单
  const menu = document.createElement("div");
  menu.innerHTML = TplToHtml.renderString(slidebar_btn_tips, {
    is_pinned: session.is_pinned,
    is_archived: session.is_archived,
  });
  const menuElement = menu.firstElementChild as HTMLElement | null;
  if (!menuElement) return;

  // fixed 定位，避免被其他元素遮挡
  menuElement.style.position = "fixed";
  const rect = anchor.getBoundingClientRect();
  menuElement.style.left = `${rect.left}px`;
  menuElement.style.top = `${rect.bottom + 4}px`;
  menuElement.style.zIndex = "9999";

  document.body.appendChild(menuElement);

  const cleanup = () => {
    menuElement.remove();
    document.removeEventListener("click", handleOutsideClick);
    globalThis.removeEventListener("scroll", closeMenuOnScroll, true);
    globalThis.removeEventListener("resize", closeMenuOnResize);
  };

  // 菜单项点击
  const handleMenuClick = async (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    const actionBtn = target.closest("[data-action]") as HTMLElement | null;
    if (!actionBtn) return;
    const action = actionBtn.dataset.action;
    e.stopPropagation();

    if (action === "pin") {
      const newPinned = !session.is_pinned;
      session.is_pinned = newPinned ? 1 : 0;
      try {
        await updateSession(session.id, { is_pinned: newPinned });
      } catch (err) {
        console.error("[slidebar] 置顶操作失败:", err);
      }
    } else if (action === "archive") {
      const newArchived = !session.is_archived;
      session.is_archived = newArchived ? 1 : 0;
      try {
        await updateSession(session.id, { is_archived: newArchived });
      } catch (err) {
        console.error("[slidebar] 归档操作失败:", err);
      }
    }

    cleanup();
    // 仅重新拉取列表，保留当前会话高亮与滚动位置控制。
    await reload_slidebar();
    refreshSidebarUi();
  };

  // 外部点击关闭
  const handleOutsideClick = (e: MouseEvent) => {
    if (!menuElement.contains(e.target as Node)) cleanup();
  };
  const closeMenuOnScroll = () => cleanup();
  const closeMenuOnResize = () => cleanup();

  menuElement.addEventListener("click", handleMenuClick);
  // 延迟绑定外部事件，避免立即触发
  setTimeout(() => {
    document.addEventListener("click", handleOutsideClick);
    globalThis.addEventListener("scroll", closeMenuOnScroll, true);
    globalThis.addEventListener("resize", closeMenuOnResize);
  }, 0);
};

const bindSlidebarEvents = (info: HTMLElement) => {
  if (eventsBound) return;
  eventsBound = true;

  const searchInput = document.getElementById("search_chat") as HTMLInputElement | null;
  if (searchInput) {
    searchInput.addEventListener("input", () => {
      searchQuery = searchInput.value;
      renderSidebar();
    });
  }

  info.addEventListener("click", (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    const loadMoreBtn = target.closest("#slidebar-load-more") as HTMLButtonElement | null;
    if (loadMoreBtn) {
      void handleLoadMore();
      return;
    }
    const moreBtn = target.closest(".chat-thread-more") as HTMLButtonElement | null;
    if (moreBtn) {
      e.preventDefault();
      e.stopPropagation();
      const sessionId = moreBtn.getAttribute("data-thread-more") ||
        moreBtn.closest("[data-thread-id]")?.getAttribute("data-thread-id") || undefined;
      if (!sessionId) return;
      const session = allSessions.find((s) => s.id === sessionId);
      if (!session) return;
      showContextMenu(moreBtn, session);
    }
  });
};

export const init_slidebar = async (uid: string): Promise<void> => {
  const slidebar_node = document.getElementById("chat-slidebar");
  if (!slidebar_node) return;

  const info = slidebarInfoNode();
  if (!info) return;

  currentUid = uid;

  bindSlidebarEvents(info);
  await reload_slidebar();
};
