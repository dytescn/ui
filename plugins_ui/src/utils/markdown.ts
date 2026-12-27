// src/utils/markdown.ts
// 轻量 Markdown 渲染：用于 skills 文档的编辑器预览，不引入额外依赖。
// 覆盖标题、段落、列表、引用、代码块、分隔线与常见行内语法。

const escapeHtml = (text: string): string =>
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

const renderInline = (raw: string): string => {
  let text = escapeHtml(raw);
  // 行内代码先占位，避免内部 * _ 等被当作强调语法
  const codes: string[] = [];
  text = text.replace(/`([^`]+)`/g, (_match, code: string) => {
    codes.push(`<code>${code}</code>`);
    return `\uE000${codes.length - 1}\uE001`;
  });
  text = text.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener">$1</a>',
  );
  text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  text = text.replace(/~~([^~]+)~~/g, "<del>$1</del>");
  return text.replace(
    /\uE000(\d+)\uE001/g,
    (_match, index: string) => codes[Number(index)] ?? "",
  );
};

/** 把 Markdown 源文渲染为预览 HTML（未闭合的块会在结尾自动收尾）。 */
export const renderMarkdown = (source: string): string => {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];
  let i = 0;
  let listType: "ul" | "ol" | null = null;

  const closeList = () => {
    if (!listType) return;
    out.push(`</${listType}>`);
    listType = null;
  };

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      closeList();
      i++;
      continue;
    }

    if (trimmed.startsWith("```")) {
      closeList();
      const lang = trimmed.slice(3).trim();
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        code.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      const langCls = lang ? ` class="language-${escapeHtml(lang)}"` : "";
      out.push(
        `<pre><code${langCls}>${escapeHtml(code.join("\n"))}</code></pre>`,
      );
      continue;
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(trimmed);
    if (heading) {
      closeList();
      const level = heading[1].length;
      out.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
      i++;
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      closeList();
      out.push("<hr>");
      i++;
      continue;
    }

    if (trimmed.startsWith(">")) {
      closeList();
      const quote: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quote.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      out.push(`<blockquote>${renderInline(quote.join(" "))}</blockquote>`);
      continue;
    }

    const ul = /^[-*+]\s+(.*)$/.exec(trimmed);
    const ol = /^\d+[.)]\s+(.*)$/.exec(trimmed);
    if (ul || ol) {
      const type: "ul" | "ol" = ul ? "ul" : "ol";
      if (listType !== type) {
        closeList();
        listType = type;
        out.push(`<${type}>`);
      }
      out.push(`<li>${renderInline((ul ? ul[1] : ol![1]).toString())}</li>`);
      i++;
      continue;
    }

    closeList();
    const paragraph: string[] = [trimmed];
    i++;
    while (i < lines.length) {
      const next = lines[i].trim();
      if (
        !next || next.startsWith("```") || /^#{1,6}\s/.test(next) ||
        /^[-*+]\s/.test(next) || /^\d+[.)]\s/.test(next) ||
        next.startsWith(">")
      ) {
        break;
      }
      paragraph.push(next);
      i++;
    }
    out.push(`<p>${renderInline(paragraph.join(" "))}</p>`);
  }

  closeList();
  return out.join("\n");
};
