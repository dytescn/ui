// rout/render_msg.ts
import {
  tpl_chat_message_dispatch as chat_message_tpl,
  tpl_chat_welcome,
} from "@funxdata/template/uicomps";
import { sendMessage, type OutgoingFile } from "../apis/cloud.ts";
import type { ChatFlow } from "../apis/flow.ts";
import {
  displayUserContent,
  escapeHtml,
  formatSize,
  isDeviceExecutionPrompt,
  normalizeAssistantContent,
  parseDeviceExecution,
  renderFlow,
  renderMarkdown,
} from "../utils/display.ts";
import { showAlert } from "../utils/dialog.ts";
import type { Tpl } from "@funxdata/pages/tplstype";

export { escapeHtml, renderMarkdown };

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

export interface MessageFile {
  uuid?: string;
  name: string;
  size?: number;
  extra?: string;
  path?: string;
}

export interface MessageTool {
  title?: string;
  command?: string;
  output?: string;
  status?: "ok" | "error" | "running";
  meta?: string;
}

export interface Message {
  role: "user" | "assistant" | "tool";
  content: string;
  html?: string;
  messageId: string;
  duration?: string;
  files?: MessageFile[];
  flow?: ChatFlow;
  tool?: MessageTool;
  pending?: boolean;
}

const formatFileCards = (files?: MessageFile[]): string => {
  if (!files || files.length === 0) return "";
  return files
    .map((file) => {
      const name = escapeHtml(file.name || "未命名文件");
      const size = escapeHtml(formatSize(Number(file.size) || 0));
      return `<div class="tpl-chat-attachment" title="${name}">
  <i class="vg-icon icon-file-info" aria-hidden="true"></i>
  <span class="text-sm">${name}</span>
  ${size ? `<span class="font-size-12 text-muted-foreground">${size}</span>` : ""}
</div>`;
    })
    .join("");
};

const copyTextToClipboard = async (text: string): Promise<boolean> => {
  const clipboard = globalThis.navigator?.clipboard;
  if (clipboard?.writeText) {
    try {
      await clipboard.writeText(text);
      return true;
    } catch {
      // WebView / 非安全上下文可能拒绝 clipboard API，继续走兜底方案
    }
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    textarea.style.top = "0";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
};

const flashCopyFeedback = (button: HTMLElement, ok: boolean) => {
  button.setAttribute("aria-label", ok ? "已复制" : "复制失败");
  button.setAttribute("title", ok ? "已复制" : "复制失败");
  if (ok) button.dataset.copied = "1";
  setTimeout(() => {
    button.setAttribute("aria-label", "复制");
    button.setAttribute("title", "复制");
    delete button.dataset.copied;
  }, 1200);
};

const getSessionUid = (): string =>
  new URLSearchParams(globalThis.location.search).get("uid") || "";

const readMessageFiles = (node: Element | null): OutgoingFile[] => {
  if (!node) return [];
  try {
    const raw = JSON.parse(node.getAttribute("data-chat-files") || "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((item) => item && typeof item === "object")
      .map((item: Record<string, unknown>) => ({
        uuid: typeof item.uuid === "string" ? item.uuid : "",
        name: typeof item.name === "string" ? item.name : "未命名文件",
        size: Number(item.size) || 0,
        extra: typeof item.extra === "string" ? item.extra : "",
        path: typeof item.path === "string" ? item.path : "",
      }))
      .filter((item) => item.uuid || item.path || item.name);
  } catch {
    return [];
  }
};

const findPreviousUserMessage = (assistantRoot: Element | null): HTMLElement | null => {
  let node = assistantRoot?.previousElementSibling ?? null;
  while (node) {
    if (
      node instanceof HTMLElement && node.getAttribute("data-role") === "user"
    ) {
      return node;
    }
    node = node.previousElementSibling;
  }
  return null;
};

const readPreviousUserContent = (
  userRoot: HTMLElement | null,
): string => {
  if (!userRoot) return "";
  const textNode = userRoot.querySelector("[data-chat-text]") as HTMLElement | null;
  if (textNode) return (textNode.innerText || textNode.textContent || "").trim();
  const bubble = userRoot.querySelector("[data-chat-bubble]") as HTMLElement | null;
  return (bubble?.innerText || bubble?.textContent || "").trim();
};

const findMessageNode = (messageId: string): HTMLElement | null => {
  const container = document.querySelector("[data-chat-message-list]");
  if (!container) return null;
  let found: HTMLElement | null = null;
  container.querySelectorAll("[data-message-id]").forEach((node) => {
    if (node.getAttribute("data-message-id") === messageId) {
      found = node as HTMLElement;
    }
  });
  return found;
};

const bindMessageActions = (container: HTMLElement) => {
  if (container.dataset.actionsBound === "1") return;
  container.dataset.actionsBound = "1";
  container.addEventListener("click", async (event) => {
    const target = event.target as HTMLElement | null;
    const actionBtn = target?.closest("[data-chat-action]") as HTMLElement | null;
    if (!actionBtn) return;
    const action = actionBtn.getAttribute("data-chat-action");

    if (action === "copy-code") {
      const block = actionBtn.closest(".tpl-chat-codeblock");
      const code = block?.querySelector("pre code") as HTMLElement | null;
      const text = code?.textContent ?? "";
      if (!text) return;
      const ok = await copyTextToClipboard(text);
      flashCopyFeedback(actionBtn, ok);
      return;
    }

    if (action === "copy") {
      const root = actionBtn.closest("[data-message-id]");
      const bubble = root?.querySelector("[data-chat-bubble]") as HTMLElement | null;
      const textNode = root?.querySelector("[data-chat-text]") as HTMLElement | null;
      const text = ((textNode?.innerText ?? bubble?.innerText) ?? "").trim();
      if (!text) return;
      const ok = await copyTextToClipboard(text);
      flashCopyFeedback(actionBtn, ok);
      return;
    }

    if (action === "regenerate") {
      const button = actionBtn as HTMLButtonElement;
      if (button.dataset.busy === "1") return;
      const root = button.closest("[data-message-id]") as HTMLElement | null;
      const messageId = root?.getAttribute("data-message-id") || "";
      const sessionUid = getSessionUid();
      const userRoot = findPreviousUserMessage(root);
      const prompt = readPreviousUserContent(userRoot);
      const files = readMessageFiles(userRoot);

      if (!sessionUid) {
        void showAlert("无法重新生成", "未找到当前对话编号，请刷新页面后重试。");
        return;
      }
      if (!prompt && files.length === 0) {
        void showAlert("无法重新生成", "未找到该回复对应的上一条用户消息。");
        return;
      }
      if (!root) return;

      const originalHtml = root.outerHTML;
      button.dataset.busy = "1";
      button.disabled = true;
      actionBtn.setAttribute("aria-busy", "true");

      root.outerHTML = renderMessage({
        role: "assistant",
        content: "正在重新生成…",
        messageId,
        pending: true,
      });

      try {
        const reply = await sendMessage(sessionUid, prompt, {
          files: files.length > 0 ? files : undefined,
        });
        if (!reply.content && !reply.content_html) {
          throw new Error("未获取到新的回复内容");
        }
        updateMessage(messageId, {
          role: "assistant",
          content: reply.content,
          html: reply.content_html || undefined,
          flow: reply.flow,
          messageId,
        });
        scrollChatToBottom(true);
      } catch (error) {
        const current = findMessageNode(messageId);
        if (current) current.outerHTML = originalHtml;
        console.error("[chat] 重新生成失败:", error);
        const message = error instanceof Error ? error.message : String(error);
        void showAlert("重新生成失败", message || "请稍后重试");
      } finally {
        delete button.dataset.busy;
        button.disabled = false;
        actionBtn.removeAttribute("aria-busy");
      }
    }
  });
};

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
  bindMessageActions(container);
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
  if (msg.role === "tool") {
    const tool = msg.tool ?? {};
    return TplToHtml.renderString(chat_message_tpl, {
      role: "tool",
      messageId: msg.messageId,
      toolTitle: tool.title || "工具调用",
      toolMeta: tool.meta || "",
      toolStatus: tool.status || "ok",
      toolCommand: tool.command || "",
      toolOutput: tool.output || "",
    });
  }
  const isUser = msg.role === "user";
  const userText = isUser ? displayUserContent(msg.content) : "";
  const assistantText = isUser ? "" : normalizeAssistantContent(msg.content);
  // 用户消息只做纯文本转义；助手消息优先用 chatllm 的 content_html，否则前端渲染 Markdown。
  const html = isUser
    ? escapeHtml(userText)
    : (msg.html || renderMarkdown(assistantText));
  const flowHtml = !isUser && !msg.pending ? renderFlow(msg.flow) : "";
  // 没有插件可处理时给出「前往插件市场」入口（内部链接由 pages 路由接管为 SPA 跳转）
  const guide = !isUser && !msg.pending && assistantText.startsWith(PLUGIN_GUIDE_PREFIX)
    ? `<div class="tpl-chat-action-bar"><a class="vg-btn btn-size-sm btn-type-brand" href="/plugins" data-chat-open-plugins>前往插件市场</a></div>`
    : "";
  return TplToHtml.renderString(chat_message_tpl, {
    role: msg.role,
    messageId: msg.messageId,
    content: msg.pending ? msg.content : html + guide,
    pending: Boolean(msg.pending),
    flowHtml,
    files: isUser ? formatFileCards(msg.files) : "",
    filesJson: isUser ? JSON.stringify(msg.files ?? []) : "[]",
    duration: msg.duration || "",
  });
};

const parseFiles = (raw: unknown): MessageFile[] =>
  Array.isArray(raw)
    ? raw
      .filter((item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === "object"
      )
      .map((item) => ({
        uuid: typeof item.uuid === "string" ? item.uuid : undefined,
        name: typeof item.name === "string" ? item.name : "未命名文件",
        size: typeof item.size === "number" ? item.size : Number(item.size) || 0,
        extra: typeof item.extra === "string" ? item.extra : undefined,
        path: typeof item.path === "string" ? item.path : undefined,
      }))
    : [];

/** 把 chat_detail 返回的行转成渲染用结构。 */
export const messageFromRow = (row: {
  id: number | string;
  role: string;
  content?: string;
  content_html?: string;
  files?: unknown;
  flow?: ChatFlow;
}): Message => {
  const content = row.content ?? "";
  const messageId = String(row.id);
  if (row.role === "user") {
    if (isDeviceExecutionPrompt(content)) {
      const tool = parseDeviceExecution(content);
      if (tool) {
        return {
          role: "tool",
          content: "",
          messageId,
          tool,
          files: [],
        };
      }
    }
    return {
      role: "user",
      content: displayUserContent(content),
      messageId,
      files: parseFiles(row.files),
    };
  }
  return {
    role: "assistant",
    content,
    html: row.content_html || undefined,
    flow: row.flow,
    messageId,
    files: [],
  };
};

// ---------- 批量渲染初始消息 ----------
// deno-lint-ignore no-explicit-any
export const renderInitMessage = (rows: any[]) => {
  const container = getMessageContainer();
  const messages: Message[] = rows.map((row) => messageFromRow(row));
  // 一次写入整批 HTML，减少返回历史消息时的逐条解析与布局抖动。
  container.innerHTML = messages.map((msg) => renderMessage(msg)).join("");
  if (messages.length > 0) scrollChatToBottom();
};

/** 新对话空状态：移除消息列表并展示欢迎区。 */
export const showChatWelcome = () => {
  const parent = document.querySelector("[data-chat-messages]") as HTMLElement | null;
  if (!parent) return;
  parent.querySelector("[data-chat-message-list]")?.remove();
  parent.querySelector(".tpl-chat-welcome")?.remove();
  const html = TplToHtml.renderString(tpl_chat_welcome, {
    title: "开始新的设计",
    description: "随便问点什么，或从下面的建议开始。",
    suggestions: [
      { title: "帮我设计一个聊天页" },
      { title: "列出可用组件" },
    ],
  });
  parent.insertAdjacentHTML("afterbegin", html);
};

// ---------- 追加消息（新消息） ----------
export const appendMessage = (msg: Message) => {
  const container = getMessageContainer();
  const html = renderMessage(msg);
  container.insertAdjacentHTML("beforeend", html);
  scrollChatToBottom();
};

/** 按 messageId 更新消息（用于占位替换、工具执行状态更新等）。 */
export const updateMessage = (messageId: string, msg: Message) => {
  const node = findMessageNode(messageId);
  if (!node) {
    appendMessage(msg);
    return;
  }
  node.outerHTML = renderMessage(msg);
  scrollChatToBottom();
};

/** 按 messageId 移除消息（用于替换「正在思考…」占位）。 */
export const removeMessage = (messageId: string) => {
  const node = findMessageNode(messageId);
  node?.remove();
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
