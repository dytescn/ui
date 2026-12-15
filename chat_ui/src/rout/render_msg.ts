// rout/render_msg.ts
import { chat_message_tpl } from "../templates.ts";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

export interface Message {
  role: "user" | "assistant";
  content: string;
  html?: string;
  messageId: string;
  duration?: string;
}

/** 用户输入按纯文本转义，避免把输入当 HTML 注入。 */
export const escapeHtml = (text: string): string =>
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

const getMessageContainer = (): HTMLElement => {
  const parent = document.querySelector("[data-chat-messages]") as HTMLElement | null;
  if (!parent) throw new Error("[data-chat-messages] 不存在");

  parent.querySelector(".tpl-chat-welcome")?.remove();

  if (!parent.style.flex) {
    parent.style.flex = "1";
    parent.style.display = "flex";
    parent.style.flexDirection = "column";
    parent.style.overflowY = "auto";
    parent.style.minHeight = "0";
  }

  let container = parent.querySelector("[data-chat-message-list]") as HTMLElement;
  if (!container) {
    container = document.createElement("div");
    container.className = "flex flex-col gap-y-6";
    container.setAttribute("data-chat-message-list", "");
    container.dataset.slot = "chat-message-group";
    parent.appendChild(container);
  }
  return container;
};

// ---------- 滚动到底部（统一入口） ----------
export const scrollChatToBottom = (smooth = false) => {
  const viewport = document.querySelector("[data-chat-messages]") as HTMLElement | null;
  if (!viewport) return;

  const scroll = () => {
    viewport.scrollTo({
      top: viewport.scrollHeight,
      behavior: smooth ? "smooth" : "auto",
    });
  };

  requestAnimationFrame(() => {
    scroll();
    requestAnimationFrame(() => {
      scroll();
      setTimeout(scroll, 100);
    });
  });
};

/** 无可用插件时的引导文案前缀（与 chatllm reply.rs 的 PLUGIN_GUIDE_TEXT 一致）。 */
const PLUGIN_GUIDE_PREFIX = "未找到可以处理该请求的插件";

// ---------- 渲染单条消息 ----------
export const renderMessage = (msg: Message): string => {
  // assistant 的 HTML 由 chatllm（markparse）转译；用户消息只做纯文本转义。
  // 注意 content_html 现在是空字符串（尚未转译），必须回退到转义文本，否则气泡为空白。
  const html = msg.html || escapeHtml(msg.content);
  // 没有插件可处理时给出「前往插件市场」入口（内部链接由 pages 路由接管为 SPA 跳转）
  const guide = msg.role !== "user" && msg.content.startsWith(PLUGIN_GUIDE_PREFIX)
    ? `<div class="tpl-chat-action-bar"><a class="vg-btn btn-size-sm btn-type-brand" href="/plugins" data-chat-open-plugins>前往插件市场</a></div>`
    : "";
  return TplToHtml.renderString(chat_message_tpl, {
    role: msg.role,
    messageId: msg.messageId,
    content: html + guide,
    duration: msg.duration || "",
  });
};

/** 把 chat_detail 返回的行转成渲染用结构。 */
export const messageFromRow = (row: {
  id: number | string;
  role: string;
  content?: string;
  content_html?: string;
}): Message => {
  // chatllm 的 list_messages 目前会移除 content 并把 content_html 置空；
  // 这里做兜底，避免单条消息缺字段导致整个消息列表渲染失败。
  const content = row.content ?? "";
  return {
    role: row.role === "user" ? "user" : "assistant",
    content,
    html: row.role === "user"
      ? escapeHtml(content)
      : (row.content_html || escapeHtml(content)),
    messageId: String(row.id),
  };
};

// ---------- 批量渲染初始消息 ----------
// deno-lint-ignore no-explicit-any
export const renderInitMessage = (rows: any[]) => {
  const container = getMessageContainer();
  container.innerHTML = "";

  const messages: Message[] = rows.map((row) => messageFromRow(row));

  messages.forEach((msg) => {
    const html = renderMessage(msg);
    container.insertAdjacentHTML("beforeend", html);
  });

  scrollChatToBottom();
};

// ---------- 追加消息（新消息） ----------
export const appendMessage = (msg: Message) => {
  const container = getMessageContainer();
  const html = renderMessage(msg);
  container.insertAdjacentHTML("beforeend", html);
  scrollChatToBottom();
};

// ---------- 向前插入（加载更早消息） ----------
export const prependMessage = (msg: Message) => {
  const container = getMessageContainer();
  const viewport = document.querySelector("[data-chat-messages]") as HTMLElement | null;

  if (!viewport) {
    container.insertAdjacentHTML("afterbegin", renderMessage(msg));
    return;
  }

  const prevScrollHeight = viewport.scrollHeight;
  const prevScrollTop = viewport.scrollTop;

  const html = renderMessage(msg);
  const first = container.firstElementChild;
  if (first) {
    first.insertAdjacentHTML("beforebegin", html);
  } else {
    container.insertAdjacentHTML("afterbegin", html);
  }

  requestAnimationFrame(() => {
    const newScrollHeight = viewport.scrollHeight;
    viewport.scrollTop = prevScrollTop + (newScrollHeight - prevScrollHeight);
  });
};
