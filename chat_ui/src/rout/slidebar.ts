// rout/slidebar.ts
import { tpl_chat_slidebar as slidebar_tpl } from "@funxdata/template/uicomps";
import { getSessions, updateSession } from "../apis/sessions.ts";
import {
  getAllDialogueTags,
  type DialogueTagRelation,
} from "../apis/tags.ts";
import type { Tpl } from "@funxdata/pages/tplstype";
import { getDateLabel } from "../utils/time.ts";
import { tagChipHtml } from "../utils/tag_dialog.ts";
import { is_dialogue_running } from "./task_monitor.ts";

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
// deno-lint-ignore no-explicit-any
let allSessions: any[] = [];
let hasMore = false;
let offset = 0;
let searchQuery = "";
let eventsBound = false;
let dialogueTags = new Map<string, DialogueTagRelation[]>();

const slidebarInfoNode = (): HTMLElement | null =>
  document.querySelector(
    "#chat-slidebar .chat-slidebar-info",
  ) as HTMLElement | null;

const loadSessions = async (pageOffset: number): Promise<unknown[]> => {
  try {
    const result = await getSessions(false, PAGE_LIMIT, pageOffset);
    return Array.isArray(result) ? result : [];
  } catch (err) {
    console.error("[slidebar] 获取会话列表失败:", err);
    return [];
  }
};

/** 加载全部对话-标签关联，供侧栏会话条目展示标签。 */
const loadDialogueTags = async (): Promise<void> => {
  try {
    const relations = await getAllDialogueTags();
    const map = new Map<string, DialogueTagRelation[]>();
    for (const relation of relations) {
      const list = map.get(relation.dialogue_id) ?? [];
      list.push(relation);
      map.set(relation.dialogue_id, list);
    }
    dialogueTags = map;
  } catch (err) {
    console.warn("[slidebar] 读取会话标签失败:", err);
  }
};

/** 给侧栏会话条目追加标签徽标。 */
const renderThreadTags = (node: HTMLElement) => {
  node.querySelectorAll<HTMLElement>("[data-thread-id]").forEach((item) => {
    const id = item.getAttribute("data-thread-id") || "";
    const tags = dialogueTags.get(id);
    if (!tags || tags.length === 0) return;
    const anchor = item.querySelector<HTMLElement>(".tpl-chat-thread-item");
    if (!anchor || anchor.querySelector(".chat-thread-tags")) return;
    const box = document.createElement("span");
    box.className = "chat-thread-tags";
    box.style.cssText =
      "display:inline-flex;align-items:center;gap:2px;margin-left:6px;max-width:55%;overflow:hidden;";
    box.innerHTML = tags
      .map((tag) =>
        tagChipHtml(
          { id: tag.tag_id, name: tag.name, color: tag.color },
          { small: true },
        )
      )
      .join("");
    anchor.appendChild(box);
  });
};

/** 在运行中任务的会话条目（会话列表项标题前）显示闪烁点。 */
const applyRunningIndicators = (node: HTMLElement | null) => {
  if (!node) return;
  node.querySelectorAll<HTMLElement>("[data-thread-id]").forEach((item) => {
    const id = item.getAttribute("data-thread-id") || "";
    const anchor = item.querySelector<HTMLElement>(".tpl-chat-thread-item");
    if (!anchor) return;
    const title = anchor.querySelector<HTMLElement>(".text-sm.text-overflow") ??
      anchor;
    const existing = title.querySelector<HTMLElement>(".chat-thread-running-dot");
    const running = Boolean(id) && is_dialogue_running(id);
    if (running && !existing) {
      const dot = document.createElement("span");
      dot.className = "chat-running-dot chat-thread-running-dot";
      dot.title = "任务执行中";
      dot.setAttribute("aria-label", "任务执行中");
      title.insertBefore(dot, title.firstChild);
    } else if (!running && existing) {
      existing.remove();
    }
  });
};

// 任务运行状态变化（开始 / 结束）时同步侧栏会话条目的闪烁点。
// deno-lint-ignore no-explicit-any
const g = globalThis as any;
if (!g.__chatRunningIndicatorBound) {
  g.__chatRunningIndicatorBound = true;
  globalThis.addEventListener("chat-running-change", () => {
    applyRunningIndicators(slidebarInfoNode());
  });
}

// 渲染侧边栏
const renderSidebar = () => {
  const node = slidebarInfoNode();
  if (!node) return;

  const filteredSessions = searchQuery.trim()
    ? allSessions.filter((session) =>
      session.title?.toLowerCase().includes(searchQuery.toLowerCase())
    )
    : allSessions;

  const groupMap: Record<string, unknown[]> = {};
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
  renderThreadTags(node);
  applyRunningIndicators(node);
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
  const [initialSessions] = await Promise.all([
    loadSessions(0),
    loadDialogueTags(),
  ]);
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
    // deno-lint-ignore no-explicit-any
    allSessions = allSessions.concat(newSessions as any[]);
    hasMore = newSessions.length === PAGE_LIMIT;
  } else {
    hasMore = false;
  }
  renderSidebar();
};

// 显示上下文菜单（使用 fixed 定位，挂载到 body）
// deno-lint-ignore no-explicit-any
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
    // 重新拉取当前视图列表（归档后条目会移出当前视图），保留当前会话高亮。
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
