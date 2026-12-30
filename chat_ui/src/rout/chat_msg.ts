// rout/chat_msg.ts
import {
  messageFromRow,
  prependMessage,
  renderInitMessage,
  scrollChatToBottom,
  showChatWelcome,
} from "./render_msg.ts";
import { getMessagesBySessionWithLimit } from "../apis/messages.ts";
import { restore_task_for_dialogue } from "./task_monitor.ts";
import { removeTaskCard } from "./task_view.ts";

const PAGE_LIMIT = 10;

let currentUid = "";
let isLoadingMore = false;
let oldestId: number | undefined = undefined;
let hasMoreBefore = false;
let loadSeq = 0;
let scrollBound = false;

const viewportEl = (): HTMLElement | null =>
  document.querySelector("[data-chat-messages]") as HTMLElement | null;

const onViewportScroll = async (viewport: HTMLElement) => {
  if (
    !currentUid ||
    isLoadingMore ||
    !hasMoreBefore ||
    oldestId === undefined ||
    viewport.scrollTop > 50
  ) {
    return;
  }
  const uid = currentUid;
  const seq = loadSeq;
  const before = oldestId;
  isLoadingMore = true;
  try {
    const more = await getMessagesBySessionWithLimit(uid, PAGE_LIMIT, before);
    if (seq !== loadSeq || uid !== currentUid) return;
    if ((more.list ?? []).length > 0) {
      // 返回为升序（旧→新），插入到顶部时需要反转
      const rowsDesc = [...more.list].reverse();
      for (const row of rowsDesc) {
        prependMessage(messageFromRow(row));
      }
      oldestId = more.first_id ?? undefined;
      hasMoreBefore = more.has_more_before;
    } else {
      hasMoreBefore = false;
    }
  } catch (err) {
    if (seq === loadSeq) {
      console.error("[chat_msg_init] 加载更早消息失败:", err);
    }
  } finally {
    if (seq === loadSeq) isLoadingMore = false;
  }
};

const bindScrollOnce = (viewport: HTMLElement) => {
  if (scrollBound) return;
  scrollBound = true;
  viewport.addEventListener("scroll", () => {
    void onViewportScroll(viewport);
  });
};

/** 欢迎区「可用组件」点击：优先交给 chat_form 的快速发送通道创建对话。 */
const bindSuggestionActions = (viewport: HTMLElement) => {
  if (viewport.dataset.suggestionBound === "1") return;
  viewport.dataset.suggestionBound = "1";
  viewport.addEventListener("click", (event) => {
    const target = event.target as HTMLElement | null;
    const btn = target?.closest<HTMLElement>('[data-chat-action="suggestion"]');
    if (!btn) return;
    const text = (btn.getAttribute("data-chat-suggestion") || btn.textContent || "")
      .trim();
    if (!text) return;
    event.preventDefault();
    // deno-lint-ignore no-explicit-any
    const g = globalThis as any;
    if (g.__chatQuickSendHandler) {
      globalThis.dispatchEvent(
        new CustomEvent("chat-quick-send", { detail: { text } }),
      );
      return;
    }
    // chat_form 尚未就绪时兜底：写入输入框并触发发送。
    const input = document.querySelector<HTMLTextAreaElement>("[data-chat-input]");
    const sendBtn = document.querySelector<HTMLButtonElement>(
      '[data-chat-action="send"]',
    );
    if (input) {
      input.value = text;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      if (sendBtn && !sendBtn.disabled) sendBtn.click();
    }
  });
};

/** 打开/切换会话：清空旧消息并加载最新一页（空 uid 显示欢迎页）。 */
export const chat_msg_open = async (uid: string): Promise<void> => {
  const nextUid = uid.trim();
  const seq = ++loadSeq;
  currentUid = nextUid;
  oldestId = undefined;
  hasMoreBefore = false;
  isLoadingMore = false;

  const viewport = viewportEl();
  if (!viewport) {
    console.warn("[chat_msg_init] [data-chat-messages] 不存在（可能为新对话）");
    return;
  }
  bindScrollOnce(viewport);
  bindSuggestionActions(viewport);

  if (!nextUid) {
    showChatWelcome();
    return;
  }

  // 切换时先清空当前消息，避免加载期间看到上一个对话的内容。
  renderInitMessage([]);

  try {
    const data = await getMessagesBySessionWithLimit(nextUid, PAGE_LIMIT);
    if (seq !== loadSeq || nextUid !== currentUid) return;
    renderInitMessage(data.list ?? []);
    if ((data.list ?? []).length > 0) {
      oldestId = data.first_id ?? undefined;
      hasMoreBefore = data.has_more_before;
      scrollChatToBottom();
    }
    // 页面切换 / 重新进入：恢复该对话仍在后台运行的任务（不打断执行）。
    void restore_task_for_dialogue(nextUid, {
      onFinish: (task) => {
        removeTaskCard(task.task_id);
        if (seq !== loadSeq || nextUid !== currentUid) return;
        if (task.status === "done") {
          void chat_msg_open(nextUid);
        }
      },
    });
  } catch (err) {
    if (seq !== loadSeq) return;
    console.error("[chat_msg_init] 初始加载失败:", err);
  }
};

/** 首次进入页面时初始化消息区。 */
export const chat_msg_init = async (uid: string): Promise<void> => {
  if (!uid) {
    const viewport = viewportEl();
    if (viewport) {
      bindScrollOnce(viewport);
      bindSuggestionActions(viewport);
    }
    return;
  }
  await chat_msg_open(uid);
};
