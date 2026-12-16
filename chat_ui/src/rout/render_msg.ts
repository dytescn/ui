// rout/render_msg.ts
import { chat_message_tpl } from "../templates.ts";
import { sendMessage, type OutgoingFile } from "../apis/cloud.ts";
import { showAlert } from "../utils/dialog.ts";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

export interface MessageFile {
  uuid?: string;
  name: string;
  size?: number;
  extra?: string;
  path?: string;
}

export interface Message {
  role: "user" | "assistant";
  content: string;
  html?: string;
  messageId: string;
  duration?: string;
  files?: MessageFile[];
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

export const formatSize = (size: number): string => {
  if (!Number.isFinite(size) || size <= 0) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
};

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

const safeLinkHref = (url: string): string => {
  const lower = url.toLowerCase();
  if (
    lower.startsWith("http://") || lower.startsWith("https://") ||
    lower.startsWith("mailto:") || lower.startsWith("/") || lower.startsWith("#")
  ) {
    return url;
  }
  return "#";
};

const inlineMarkdown = (text: string): string => {
  let out = text
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/__([^_]+)__/g, "<strong>$1</strong>")
    .replace(/~~([^~]+)~~/g, "<del>$1</del>")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>")
    .replace(/(^|[^_\w])_([^_\n]+)_/g, "$1<em>$2</em>");

  out = out.replace(
    /!\[([^\]]*)\]\(([^)\s]+)\)/g,
    (_match, alt: string, url: string) =>
      `<img src="${safeLinkHref(url)}" alt="${alt}" loading="lazy">`,
  );
  out = out.replace(
    /\[([^\]]+)\]\(([^)\s]+)\)/g,
    (_match, label: string, url: string) =>
      `<a href="${safeLinkHref(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`,
  );
  return out;
};

interface MarkdownListItem {
  indent: number;
  ordered: boolean;
  text: string;
  task?: boolean;
  checked?: boolean;
}

interface MarkdownListItemNode {
  text: string;
  ordered: boolean;
  task?: boolean;
  checked?: boolean;
  children: MarkdownListItemNode[];
}

const renderListNodes = (nodes: MarkdownListItemNode[]): string => {
  let html = "";
  let currentOrdered: boolean | null = null;
  for (const node of nodes) {
    if (currentOrdered === null || node.ordered !== currentOrdered) {
      if (currentOrdered !== null) html += currentOrdered ? "</ol>" : "</ul>";
      html += node.ordered ? "<ol>" : "<ul>";
      currentOrdered = node.ordered;
    }
    const content = inlineMarkdown(node.text);
    const children = node.children.length ? renderListNodes(node.children) : "";
    if (node.task) {
      html += `<li class="task-list-item"><input class="task-list-item-checkbox" type="checkbox" disabled${
        node.checked ? " checked" : ""
      }> ${content}${children}</li>`;
    } else {
      html += `<li>${content}${children}</li>`;
    }
  }
  if (currentOrdered !== null) html += currentOrdered ? "</ol>" : "</ul>";
  return html;
};

const parseListNodes = (
  items: MarkdownListItem[],
  index: number,
  indent: number,
): { nodes: MarkdownListItemNode[]; next: number } => {
  const nodes: MarkdownListItemNode[] = [];
  let i = index;
  while (i < items.length) {
    const item = items[i];
    if (item.indent < indent) break;
    if (item.indent > indent) {
      const nested = parseListNodes(items, i, item.indent);
      if (nodes.length) {
        nodes[nodes.length - 1].children.push(...nested.nodes);
      } else {
        nodes.push(...nested.nodes);
      }
      i = nested.next;
      continue;
    }
    const node: MarkdownListItemNode = {
      text: item.text,
      ordered: item.ordered,
      task: item.task,
      checked: item.checked,
      children: [],
    };
    i++;
    if (i < items.length && items[i].indent > indent) {
      const nested = parseListNodes(items, i, items[i].indent);
      node.children.push(...nested.nodes);
      i = nested.next;
    }
    nodes.push(node);
  }
  return { nodes, next: i };
};

const renderListItems = (items: MarkdownListItem[]): string => {
  if (items.length === 0) return "";
  const { nodes } = parseListNodes(items, 0, items[0].indent);
  return renderListNodes(nodes);
};

const isHorizontalRule = (line: string): boolean =>
  /^\s*(---+|\*\*\*+|___+)\s*$/.test(line);

const isTableSeparator = (line: string): boolean =>
  /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(line);

const splitTableRow = (row: string): string[] =>
  row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) =>
    cell.trim()
  );

/** 轻量 Markdown → HTML：先提取代码块 / 行内代码并转义，再还原块级与行内语法。 */
export const renderMarkdown = (source: string): string => {
  const raw = (source || "").replace(/\r\n?/g, "\n");
  const blocks: string[] = [];
  const inlineCodes: string[] = [];

  // 围栏代码块 ```lang ... ```
  let work = raw.replace(
    /```([\w+-]*)[ \t]*\n?([\s\S]*?)```/g,
    (_match, lang: string, code: string) => {
      const langClass = lang ? ` class="language-${escapeHtml(lang)}"` : "";
      const index = blocks.push(
        `<pre class="tpl-chat-code"><code${langClass}>${
          escapeHtml(code.replace(/\n$/, ""))
        }</code></pre>`,
      ) - 1;
      return `\u0000BLOCK${index}\u0000`;
    },
  );
  // 未闭合代码块（流式回复中途）：剩余内容按代码块展示
  work = work.replace(
    /```([\w+-]*)[ \t]*\n?([\s\S]*)$/,
    (_match, lang: string, code: string) => {
      const langClass = lang ? ` class="language-${escapeHtml(lang)}"` : "";
      const index = blocks.push(
        `<pre class="tpl-chat-code"><code${langClass}>${
          escapeHtml(code)
        }</code></pre>`,
      ) - 1;
      return `\u0000BLOCK${index}\u0000`;
    },
  );

  let escaped = escapeHtml(work);
  escaped = escaped.replace(/`([^`\n]+)`/g, (_match, code: string) => {
    const index = inlineCodes.push(`<code>${code}</code>`) - 1;
    return `\u0000INLINE${index}\u0000`;
  });

  const renderBlocks = (lines: string[]): string[] => {
    const out: string[] = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();
      if (!trimmed) {
        i++;
        continue;
      }

      const blockMatch = trimmed.match(/^\u0000BLOCK(\d+)\u0000$/);
      if (blockMatch) {
        out.push(blocks[Number(blockMatch[1])] ?? "");
        i++;
        continue;
      }

      if (isHorizontalRule(line)) {
        out.push("<hr>");
        i++;
        continue;
      }

      const heading = line.match(/^(#{1,6})\s+(.*)$/);
      if (heading) {
        const level = heading[1].length;
        out.push(`<h${level}>${inlineMarkdown(heading[2].trim())}</h${level}>`);
        i++;
        continue;
      }

      if (
        line.includes("|") && i + 1 < lines.length &&
        isTableSeparator(lines[i + 1])
      ) {
        const headers = splitTableRow(line);
        const aligns = splitTableRow(lines[i + 1]).map((cell) =>
          cell.startsWith(":") && cell.endsWith(":")
            ? "center"
            : cell.endsWith(":")
            ? "right"
            : cell.startsWith(":")
            ? "left"
            : ""
        );
        i += 2;
        const rows: string[][] = [];
        while (
          i < lines.length && lines[i].includes("|") && lines[i].trim() &&
          !/^\u0000BLOCK\d+\u0000$/.test(lines[i].trim())
        ) {
          rows.push(splitTableRow(lines[i]));
          i++;
        }
        const alignAttr = (index: number) =>
          aligns[index] ? ` style="text-align:${aligns[index]}"` : "";
        const thead = headers.map((cell, index) =>
          `<th${alignAttr(index)}>${inlineMarkdown(cell)}</th>`
        ).join("");
        const tbody = rows.map((row) =>
          `<tr>${
            headers.map((_, index) =>
              `<td${alignAttr(index)}>${inlineMarkdown(row[index] ?? "")}</td>`
            ).join("")
          }</tr>`
        ).join("");
        out.push(
          `<table><thead><tr>${thead}</tr></thead>${
            tbody ? `<tbody>${tbody}</tbody>` : ""
          }</table>`,
        );
        continue;
      }

      if (/^\s*(?:&gt;|>)\s?/.test(line)) {
        const quoteLines: string[] = [];
        while (i < lines.length && /^\s*(?:&gt;|>)\s?/.test(lines[i])) {
          quoteLines.push(lines[i].replace(/^\s*(?:&gt;|>)\s?/, ""));
          i++;
        }
        const inner = renderBlocks(quoteLines).join("\n");
        out.push(`<blockquote>${inner}</blockquote>`);
        continue;
      }

      if (/^\s*([-*+]|\d+[.)])\s+/.test(line)) {
        const items: MarkdownListItem[] = [];
        while (i < lines.length) {
          const match = lines[i].match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
          if (!match) break;
          let text = match[3];
          let task = false;
          let checked = false;
          const taskMatch = text.match(/^\[([ xX])\]\s+(.*)$/);
          if (taskMatch) {
            task = true;
            checked = taskMatch[1].toLowerCase() === "x";
            text = taskMatch[2];
          }
          items.push({
            indent: Math.floor(match[1].replace(/\t/g, "  ").length / 2),
            ordered: /\d/.test(match[2]),
            text,
            task,
            checked,
          });
          i++;
        }
        out.push(renderListItems(items));
        continue;
      }

      const paragraph: string[] = [trimmed];
      i++;
      while (i < lines.length) {
        const next = lines[i];
        if (!next.trim()) break;
        if (/^\u0000BLOCK\d+\u0000$/.test(next.trim())) break;
        if (/^#{1,6}\s+/.test(next)) break;
        if (isHorizontalRule(next)) break;
        if (/^\s*>\s?/.test(next)) break;
        if (/^\s*([-*+]|\d+[.)])\s+/.test(next)) break;
        if (
          next.includes("|") && i + 1 < lines.length &&
          isTableSeparator(lines[i + 1])
        ) break;
        paragraph.push(next.trim());
        i++;
      }
      out.push(
        `<p>${
          paragraph.map((text) => inlineMarkdown(text)).join("<br>")
        }</p>`,
      );
    }
    return out;
  };

  let html = renderBlocks(escaped.split("\n")).join("\n");
  html = html.replace(
    /\u0000INLINE(\d+)\u0000/g,
    (_m, index: string) => inlineCodes[Number(index)] ?? "",
  );
  html = html.replace(
    /\u0000BLOCK(\d+)\u0000/g,
    (_m, index: string) => blocks[Number(index)] ?? "",
  );
  return html;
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

const bindMessageActions = (container: HTMLElement) => {
  if (container.dataset.actionsBound === "1") return;
  container.dataset.actionsBound = "1";
  container.addEventListener("click", async (event) => {
    const target = event.target as HTMLElement | null;
    const actionBtn = target?.closest("[data-chat-action]") as HTMLElement | null;
    if (!actionBtn) return;
    const action = actionBtn.getAttribute("data-chat-action");

    if (action === "copy") {
      const root = actionBtn.closest("[data-message-id]");
      const bubble = root?.querySelector("[data-chat-bubble]") as HTMLElement | null;
      const textNode = root?.querySelector("[data-chat-text]") as HTMLElement | null;
      const text = ((textNode?.innerText ?? bubble?.innerText) ?? "").trim();
      if (!text) return;
      const ok = await copyTextToClipboard(text);
      actionBtn.setAttribute("aria-label", ok ? "已复制" : "复制失败");
      actionBtn.setAttribute("title", ok ? "已复制" : "复制失败");
      if (ok) actionBtn.dataset.copied = "1";
      setTimeout(() => {
        actionBtn.setAttribute("aria-label", "复制");
        actionBtn.setAttribute("title", "复制");
        delete actionBtn.dataset.copied;
      }, 1200);
      return;
    }

    if (action === "regenerate") {
      const button = actionBtn as HTMLButtonElement;
      if (button.dataset.busy === "1") return;
      const root = button.closest("[data-message-id]") as HTMLElement | null;
      const bubble = root?.querySelector("[data-chat-bubble]") as HTMLElement | null;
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
      if (!bubble) return;

      const originalHtml = bubble.innerHTML;
      button.dataset.busy = "1";
      button.disabled = true;
      actionBtn.setAttribute("aria-busy", "true");
      bubble.innerHTML = `<p>正在重新生成…</p>`;

      try {
        const reply = await sendMessage(sessionUid, prompt, {
          files: files.length > 0 ? files : undefined,
        });
        if (!reply.content && !reply.content_html) {
          throw new Error("未获取到新的回复内容");
        }
        bubble.innerHTML = reply.content_html || renderMarkdown(reply.content);
        scrollChatToBottom(true);
      } catch (error) {
        bubble.innerHTML = originalHtml;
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
  const isUser = msg.role === "user";
  // 用户消息只做纯文本转义；助手消息优先用 chatllm 的 content_html，否则前端渲染 Markdown。
  const html = isUser
    ? escapeHtml(msg.content)
    : (msg.html || renderMarkdown(msg.content));
  // 没有插件可处理时给出「前往插件市场」入口（内部链接由 pages 路由接管为 SPA 跳转）
  const guide = !isUser && msg.content.startsWith(PLUGIN_GUIDE_PREFIX)
    ? `<div class="tpl-chat-action-bar"><a class="vg-btn btn-size-sm btn-type-brand" href="/plugins" data-chat-open-plugins>前往插件市场</a></div>`
    : "";
  return TplToHtml.renderString(chat_message_tpl, {
    role: msg.role,
    messageId: msg.messageId,
    content: html + guide,
    files: isUser ? formatFileCards(msg.files) : "",
    filesJson: isUser ? JSON.stringify(msg.files ?? []) : "[]",
    duration: msg.duration || "",
  });
};

/** 把 chat_detail 返回的行转成渲染用结构。 */
export const messageFromRow = (row: {
  id: number | string;
  role: string;
  content?: string;
  content_html?: string;
  files?: unknown;
}): Message => {
  const content = row.content ?? "";
  const files: MessageFile[] = Array.isArray(row.files)
    ? row.files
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
  return {
    role: row.role === "user" ? "user" : "assistant",
    content,
    html: row.role === "user" ? undefined : (row.content_html || undefined),
    messageId: String(row.id),
    files,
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

/** 按 messageId 移除消息（用于替换「正在思考…」占位）。 */
export const removeMessage = (messageId: string) => {
  const container = document.querySelector("[data-chat-message-list]");
  if (!container) return;
  container.querySelectorAll("[data-message-id]").forEach((node) => {
    if (node.getAttribute("data-message-id") === messageId) node.remove();
  });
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
