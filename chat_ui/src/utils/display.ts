// src/utils/display.ts
// 对话内容与流程展示的纯函数：Markdown 渲染、流程面板、设备上下文/工具结果解析。
import type { ChatFlow, ChatFlowCall, ChatFlowStage } from "../apis/flow.ts";

/** 用户输入按纯文本转义，避免把输入当 HTML 注入。 */
export const escapeHtml = (text: string): string =>
  String(text ?? "").replace(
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

const renderCodeBlock = (lang: string, code: string): string => {
  const label = lang ? escapeHtml(lang) : "text";
  const langClass = lang ? ` class="language-${escapeHtml(lang)}"` : "";
  return `<div class="tpl-chat-codeblock" data-lang="${label}">
  <div class="tpl-chat-codeblock-head">
    <span class="tpl-chat-codeblock-lang">${label}</span>
    <button class="vg-btn btn-icons btn-size-sm tpl-chat-codeblock-copy" type="button" data-chat-action="copy-code" aria-label="复制代码" title="复制代码">
      <i class="vg-icon icon-copy" aria-hidden="true"></i>
    </button>
  </div>
  <pre class="tpl-chat-code"><code${langClass}>${escapeHtml(code)}</code></pre>
</div>`;
};

/** 轻量 Markdown → HTML：先提取代码块 / 行内代码并转义，再还原块级与行内语法。 */
export const renderMarkdown = (source: string): string => {
  const raw = (source || "").replace(/\r\n?/g, "\n");
  const blocks: string[] = [];
  const inlineCodes: string[] = [];

  // 围栏代码块 ```lang ... ```
  let work = raw.replace(
    /```([\w+-]*)[ \t]*\n?([\s\S]*?)```/g,
    (_match, lang: string, code: string) => {
      const index = blocks.push(
        renderCodeBlock(lang, code.replace(/\n$/, "")),
      ) - 1;
      return `\u0000BLOCK${index}\u0000`;
    },
  );
  // 未闭合代码块（流式回复中途）：剩余内容按代码块展示
  work = work.replace(
    /```([\w+-]*)[ \t]*\n?([\s\S]*)$/,
    (_match, lang: string, code: string) => {
      const index = blocks.push(renderCodeBlock(lang, code)) - 1;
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
          aligns[index] ? ` class="text-${aligns[index]}"` : "";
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

const FLOW_STAGE_LABELS: Record<string, string> = {
  think: "思考",
  plugins: "插件",
  reply: "回复",
};

const statusText = (status?: string): string => {
  switch (status) {
    case "ok":
    case "done":
      return "完成";
    case "error":
      return "失败";
    case "skipped":
      return "跳过";
    case "running":
      return "执行中";
    default:
      return status || "";
  }
};

const formatDuration = (ms?: number): string => {
  if (ms === undefined || ms === null || !Number.isFinite(ms)) return "";
  if (ms < 1000) return `${Math.max(0, Math.round(ms))} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
};

const displayText = (value: unknown): string => {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return value;
  if (
    typeof value === "object" && value &&
    typeof (value as { content?: unknown }).content === "string"
  ) {
    return (value as { content: string }).content;
  }
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
};

const flowList = (label: string, values: unknown): string => {
  if (!Array.isArray(values)) return "";
  const items = values
    .map((value) => displayText(value).trim())
    .filter(Boolean);
  if (items.length === 0) return "";
  return `<div class="tpl-chat-flow-row">
    <span class="tpl-chat-flow-label">${escapeHtml(label)}</span>
    <div class="tpl-chat-flow-values">${
    items.map((item) => `<pre class="tpl-chat-flow-pre">${escapeHtml(item)}</pre>`)
      .join("")
  }</div>
  </div>`;
};

const renderFlowCall = (call: ChatFlowCall): string => {
  const title = String(call.plugin || call.plugin_uuid || "插件调用");
  const callbacks = Array.isArray(call.callbacks) && call.callbacks.length
    ? call.callbacks.join(", ")
    : (call.callback || "");
  const meta = [
    callbacks,
    statusText(call.status),
    formatDuration(call.duration_ms),
  ].filter(Boolean).join(" · ");
  const params = call.params && typeof call.params === "object"
    ? call.params as Record<string, unknown>
    : {};
  const keyword = call.prompt || String(params.keyword ?? "");
  const prompt = params.prompt !== undefined ? displayText(params.prompt) : "";
  const response = call.response !== undefined ? displayText(call.response) : "";
  const rows = [
    keyword
      ? `<div class="tpl-chat-flow-call-kw">检索词：${escapeHtml(keyword)}</div>`
      : "",
    prompt
      ? `<div class="tpl-chat-flow-call-row"><span class="tpl-chat-flow-label">输入</span><pre class="tpl-chat-flow-pre">${
        escapeHtml(prompt)
      }</pre></div>`
      : "",
    response
      ? `<div class="tpl-chat-flow-call-row"><span class="tpl-chat-flow-label">响应</span><pre class="tpl-chat-flow-pre">${
        escapeHtml(response)
      }</pre></div>`
      : "",
    call.error
      ? `<div class="tpl-chat-flow-error">${escapeHtml(call.error)}</div>`
      : "",
  ].filter(Boolean).join("");
  return `<div class="tpl-chat-tool-call tpl-chat-flow-call" data-status="${
    escapeHtml(call.status ?? "")
  }">
    <div class="flex items-center gap-2">
      <i class="vg-icon icon-task" aria-hidden="true"></i>
      <span class="text-sm font-medium">${escapeHtml(title)}</span>
      <span class="font-size-12">${escapeHtml(meta)}</span>
    </div>
    ${rows}
  </div>`;
};

const renderFlowStage = (stage: ChatFlowStage): string => {
  const label = FLOW_STAGE_LABELS[stage.key] ?? stage.key;
  const meta = [
    statusText(stage.status),
    formatDuration(stage.duration_ms),
  ].filter(Boolean).join(" · ");
  const skipped = stage.status === "skipped";
  let body = "";
  if (!skipped) {
    const parts: string[] = [];
    const input = stage.input !== undefined ? displayText(stage.input).trim() : "";
    if (input) {
      parts.push(
        `<div class="tpl-chat-flow-row"><span class="tpl-chat-flow-label">输入</span><pre class="tpl-chat-flow-pre">${
          escapeHtml(input)
        }</pre></div>`,
      );
    }
    parts.push(flowList("提示词", stage.prompts));
    parts.push(flowList("输入", stage.inputs));
    parts.push(flowList("输出", stage.outputs));
    if (stage.key === "plugins" && Array.isArray(stage.calls) && stage.calls.length) {
      parts.push(
        `<div class="tpl-chat-flow-calls">${
          stage.calls.map(renderFlowCall).join("")
        }</div>`,
      );
    } else if (Array.isArray(stage.calls) && stage.calls.length) {
      parts.push(
        `<div class="tpl-chat-flow-calls">${
          stage.calls.map(renderFlowCall).join("")
        }</div>`,
      );
    }
    body = parts.join("");
  }
  return `<section class="tpl-chat-flow-stage" data-stage="${escapeHtml(stage.key)}" data-status="${
    escapeHtml(stage.status ?? "")
  }">
    <header class="tpl-chat-flow-stage-head">
      <span class="tpl-chat-flow-stage-title">${escapeHtml(label)}</span>
      <span class="tpl-chat-flow-stage-meta">${escapeHtml(meta)}</span>
    </header>
    ${body ? `<div class="tpl-chat-flow-stage-body">${body}</div>` : ""}
  </section>`;
};

/** 渲染 chatllm 轮次流程摘要（think → plugins → reply）。 */
export const renderFlow = (
  flow?: ChatFlow | null,
  options: { open?: boolean } = {},
): string => {
  const stages = Array.isArray(flow?.stages)
    ? flow!.stages!.filter((stage) => stage && stage.key)
    : [];
  if (stages.length === 0) return "";
  const summary = stages.map((stage) => FLOW_STAGE_LABELS[stage.key] ?? stage.key)
    .join(" → ");
  const meta = [
    summary,
    formatDuration(flow?.duration_ms),
    statusText(flow?.status),
  ].filter(Boolean).join(" · ");
  // 运行中 / 失败时默认展开，其余默认折叠；调用方可用 options.open 覆盖。
  const open = (options.open ?? (flow?.status === "error" || flow?.status === "running"))
    ? " open"
    : "";
  return `<details class="tpl-chat-reasoning tpl-chat-flow" data-flow-status="${
    escapeHtml(flow?.status ?? "")
  }"${open}>
  <summary>
    <i class="vg-icon icon-task" aria-hidden="true"></i>
    <span>处理流程</span>
    <span class="font-size-12">${escapeHtml(meta)}</span>
  </summary>
  <div class="tpl-chat-flow-stages">${stages.map(renderFlowStage).join("")}</div>
</details>`;
};

/** 设备对话的用户消息：隐藏 [设备管理上下文]，只展示 [用户需求] 部分。 */
export const displayUserContent = (content: string): string => {
  const text = content ?? "";
  if (text.trimStart().startsWith("[设备管理上下文]")) {
    const marker = "[用户需求]";
    const index = text.indexOf(marker);
    if (index >= 0) {
      const body = text.slice(index + marker.length).trim();
      if (body) return body;
    }
  }
  return text;
};

/**
 * 助手内容规范化：插件/模型返回 JSON 信封（`{"data":{"outputs":[...]}}` /
 * `{"outputs":[...]}`）时只展示 `outputs` 文本，与 chatllm 的回复规范化一致。
 * 其它内容（普通文本、无 outputs 的 JSON）原样返回。
 */
export const normalizeAssistantContent = (content: string): string => {
  const raw = content ?? "";
  const text = raw.trim();
  if (!text.startsWith("{") || !text.endsWith("}")) return raw;
  try {
    const value = JSON.parse(text) as Record<string, unknown>;
    const data = (value?.data && typeof value.data === "object"
      ? value.data
      : value) as Record<string, unknown>;
    const outputs = Array.isArray(data?.outputs)
      ? data.outputs
      : (Array.isArray(value?.outputs) ? value.outputs : []);
    const items = outputs
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean);
    if (items.length > 0) return items.join("\n\n");
  } catch {
    // 不是合法 JSON：按原文本展示
  }
  return raw;
};

export interface DeviceToolData {
  title: string;
  command: string;
  output: string;
  status: "ok" | "error";
  meta: string;
}

const DEVICE_RESULT_PREFIX = "[device_ops ssh_exec 执行结果]";

export const isDeviceExecutionPrompt = (content: string): boolean =>
  (content ?? "").trimStart().startsWith(DEVICE_RESULT_PREFIX);

const extractFenceAfter = (text: string, label: string): string | null => {
  const index = text.indexOf(label);
  if (index < 0) return null;
  const after = text.slice(index + label.length).replace(/^\s+/, "");
  if (after.startsWith("（空）")) return "";
  const match = after.match(/^```[^\n]*\n?([\s\S]*?)```/);
  if (match) return match[1].replace(/\s+$/, "");
  return after.split(/\n\s*\n/)[0]?.trim() ?? "";
};

/** 解析 chatllm 历史中的 device_ops 执行结果 prompt，用于折叠展示为工具卡片。 */
export const parseDeviceExecution = (content: string): DeviceToolData | null => {
  if (!isDeviceExecutionPrompt(content)) return null;
  let body = content.trimStart().slice(DEVICE_RESULT_PREFIX.length).trim();
  const cut = body.indexOf("\n\n请根据执行结果继续");
  if (cut >= 0) body = body.slice(0, cut).trim();
  const chunks = body.split(/\n{2,}(?=命令：)/).filter((chunk) =>
    chunk.trim().length > 0
  );
  const commands: string[] = [];
  const outputs: string[] = [];
  const exitCodes: number[] = [];

  for (const chunk of chunks) {
    const command = extractFenceAfter(chunk, "命令：") ?? "";
    if (command) commands.push(command);
    const exitMatch = chunk.match(/exit_code：\s*(-?\d+)/);
    const exitCode = exitMatch ? Number(exitMatch[1]) : 0;
    exitCodes.push(exitCode);
    const stdout = extractFenceAfter(chunk, "stdout：");
    const stderr = extractFenceAfter(chunk, "stderr：");
    const truncated = chunk.match(/输出被截断[^\n]*/)?.[0] ?? "";
    const outputParts: string[] = [];
    if (stdout !== null) outputParts.push(stdout || "（无输出）");
    if (stderr) outputParts.push(`stderr:\n${stderr}`);
    if (truncated) outputParts.push(truncated);
    const output = outputParts.join("\n\n");
    if (output) outputs.push(output);
  }

  const failed = exitCodes.some((code) => code !== 0);
  const exitMeta = exitCodes.length <= 1
    ? `exit_code ${exitCodes[0] ?? 0}`
    : `exit_code ${exitCodes.join(", ")}`;
  return {
    title: "SSH 执行",
    command: commands.join("\n\n"),
    output: outputs.join("\n\n") || "（无输出）",
    status: failed ? "error" : "ok",
    meta: exitMeta,
  };
};
