// rout/session.ts
// 页内会话切换：点击侧边栏对话 / 新建对话 / 浏览器前进后退时，只局部刷新
// 顶栏、消息和侧栏高亮，不重新加载页面模块，也不重建整个页面。
import { chat_msg_open } from "./chat_msg.ts";
import { header_set_session } from "./header.ts";
import { set_slidebar_active } from "./slidebar.ts";

const CHAT_PATH = "/chat";
let currentUid = "";
let initialized = false;

export const get_current_chat_uid = (): string => currentUid;

const is_chat_path = (pathname: string): boolean =>
  pathname === CHAT_PATH || pathname === `${CHAT_PATH}/`;

const uid_from_search = (search: string): string =>
  new URLSearchParams(search).get("uid")?.trim() ?? "";

const chat_url_for_uid = (uid: string): string =>
  uid ? `${CHAT_PATH}?uid=${encodeURIComponent(uid)}` : CHAT_PATH;

const current_url = (): string =>
  `${globalThis.location.pathname}${globalThis.location.search}${globalThis.location.hash}`;

const is_plain_left_click = (event: MouseEvent): boolean =>
  event.button === 0 &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey &&
  !event.altKey;

/**
 * 当前是否处于已挂载的 chat 页面。
 * pages 路由切走时只移除脚本、不会移除 chat_ui 注册在 document 上的监听，
 * 残留监听若继续拦截 /chat 链接，会让其他页面点击侧栏「AI 对话」时无法加载路由。
 */
const is_chat_view_mounted = (): boolean =>
  is_chat_path(globalThis.location.pathname) &&
  document.querySelector("[data-chat-messages]") !== null;

const find_chat_anchor = (target: EventTarget | null): HTMLAnchorElement | null => {
  if (!(target instanceof Element)) return null;
  const anchor = target.closest("a");
  if (!(anchor instanceof HTMLAnchorElement)) return null;
  if (anchor.target && anchor.target !== "_self") return null;
  if (anchor.hasAttribute("download")) return null;
  const href = anchor.getAttribute("href");
  if (!href || href.startsWith("#")) return null;
  try {
    const url = new URL(anchor.href, globalThis.location.href);
    if (url.origin !== globalThis.location.origin) return null;
    if (!is_chat_path(url.pathname)) return null;
    return anchor;
  } catch {
    return null;
  }
};

/**
 * 切换当前对话：更新地址栏、侧栏高亮、顶栏与消息区。
 * history 为 none 时只同步 UI（浏览器前进后退 / 主动调用方已处理地址栏）。
 */
export const open_chat_session = async (
  uid: string,
  url?: string,
  options: { history?: "push" | "replace" | "none" } = {},
): Promise<void> => {
  const nextUid = uid.trim();
  const targetUrl = url ?? chat_url_for_uid(nextUid);
  const historyMode = options.history ?? "push";

  if (historyMode !== "none") {
    const sameUrl = targetUrl === current_url();
    if (!sameUrl) {
      if (historyMode === "replace") {
        globalThis.history.replaceState({ sys: true }, "", targetUrl);
      } else {
        globalThis.history.pushState({ sys: true }, "", targetUrl);
      }
    } else if (nextUid === currentUid) {
      return;
    }
  }

  currentUid = nextUid;
  set_slidebar_active(nextUid);

  // 通知输入区同步当前会话上下文，保证发送立即使用新的 uid。
  globalThis.dispatchEvent(
    new CustomEvent("chat-session-change", {
      detail: { uid: nextUid, url: targetUrl },
    }),
  );

  // 顶栏与消息区并行刷新，各自内部做请求序号保护。
  await Promise.all([
    header_set_session(nextUid),
    chat_msg_open(nextUid),
  ]);
};

const sync_from_location = () => {
  if (!is_chat_path(globalThis.location.pathname)) return;
  const uid = uid_from_search(globalThis.location.search);
  void open_chat_session(uid, current_url(), { history: "none" }).catch((error) => {
    console.error("[chat] 同步对话失败:", error);
  });
};

/** 注册页内会话导航（链接拦截、前进后退同步）。 */
export const init_session_navigation = (): void => {
  // deno-lint-ignore no-explicit-any
  const g = globalThis as any;
  if (initialized) return;
  initialized = true;
  currentUid = uid_from_search(globalThis.location.search);

  // 释放旧页面实例注册的全局监听，避免重复触发。
  if (g.__chatSessionClickHandler) {
    document.removeEventListener("click", g.__chatSessionClickHandler, true);
  }
  if (g.__chatSessionPopHandler) {
    globalThis.removeEventListener("popstate", g.__chatSessionPopHandler);
  }

  // 捕获阶段拦截 /chat 链接，先于 pages 路由的点击处理；
  // 只在 chat 页面内接管，其他页面（残留监听）放行给 pages 路由做页面加载。
  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || !is_plain_left_click(event)) return;
    if (!is_chat_view_mounted()) return;
    const anchor = find_chat_anchor(event.target);
    if (!anchor) return;
    let url: URL;
    try {
      url = new URL(anchor.href, globalThis.location.href);
    } catch {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const targetUrl = `${url.pathname}${url.search}${url.hash}`;
    const uid = uid_from_search(url.search);
    void open_chat_session(uid, targetUrl).catch((error) => {
      console.error("[chat] 切换对话失败:", error);
    });
  };
  g.__chatSessionClickHandler = onClick;
  document.addEventListener("click", onClick, true);

  const onPopState = () => {
    if (!is_chat_view_mounted()) return;
    sync_from_location();
  };
  g.__chatSessionPopHandler = onPopState;
  globalThis.addEventListener("popstate", onPopState);
};
