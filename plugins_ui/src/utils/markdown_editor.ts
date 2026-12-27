// src/utils/markdown_editor.ts
// 绑定模板 `tpl_markdown_editor` 的编辑/预览切换与预览渲染。

import { renderMarkdown } from "./markdown.ts";

export interface MarkdownEditorBindOptions {
  /** 输入变化时回调（返回值用于缓存源文） */
  onInput?: (value: string, editor: HTMLElement) => void;
  /** 在编辑区按 Ctrl/Cmd+S 时回调 */
  onSave?: (value: string, editor: HTMLElement) => void;
}

/** 给 root 内所有 `[data-markdown-editor]` 绑定标签切换与预览渲染。 */
export const bindMarkdownEditors = (
  root: ParentNode,
  options: MarkdownEditorBindOptions = {},
): void => {
  root.querySelectorAll<HTMLElement>("[data-markdown-editor]").forEach((editor) => {
    const input = editor.querySelector<HTMLTextAreaElement>("[data-md-input]");
    const preview = editor.querySelector<HTMLElement>("[data-md-preview]");
    const tabs = Array.from(editor.querySelectorAll<HTMLElement>("[data-tab]"));
    const panes = Array.from(
      editor.querySelectorAll<HTMLElement>("[data-md-pane]"),
    );
    const render = () => {
      if (preview && input) preview.innerHTML = renderMarkdown(input.value);
    };
    const activate = (key: string) => {
      tabs.forEach((tab) => {
        const active = tab.dataset.tab === key;
        tab.classList.toggle("is-active", active);
        tab.setAttribute("aria-selected", String(active));
      });
      panes.forEach((pane) => {
        pane.hidden = pane.dataset.mdPane !== key;
      });
      if (key === "preview") render();
    };
    tabs.forEach((tab) => {
      tab.addEventListener("click", () => activate(tab.dataset.tab || "edit"));
    });
    input?.addEventListener("input", () => {
      options.onInput?.(input.value, editor);
      const previewPane = panes.find((pane) => pane.dataset.mdPane === "preview");
      if (previewPane && !previewPane.hidden) render();
    });
    input?.addEventListener("keydown", (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        options.onSave?.(input.value, editor);
      }
    });
    activate("edit");
    render();
  });
};
