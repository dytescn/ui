// utils/tag_dialog.ts
// 会话标签编辑弹窗：列出全部标签并支持多选、创建新标签、保存到当前对话。
import {
  createTag,
  listTags,
  setDialogueTags,
  type DialogueTag,
} from "../apis/tags.ts";

export interface TagDialogResult {
  confirmed: boolean;
  tags: DialogueTag[];
}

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

/** 颜色只允许 `#hex` 或简单色名，避免属性注入。 */
export const sanitizeTagColor = (color?: string): string => {
  const value = (color ?? "").trim();
  if (!value) return "";
  if (/^#[0-9a-fA-F]{3,8}$/.test(value)) return value;
  if (/^[a-zA-Z][a-zA-Z0-9_-]{0,15}$/.test(value)) return value;
  return "";
};

/** 渲染单个标签徽标（样式内联，避免依赖 stylesheet 版本）。 */
export const tagChipHtml = (
  tag: DialogueTag,
  options: { removable?: boolean; small?: boolean } = {},
): string => {
  const color = sanitizeTagColor(tag.color);
  const base =
    "display:inline-flex;align-items:center;gap:2px;padding:0 6px;height:18px;line-height:16px;border:1px solid var(--color-border,#e5e5e5);border-radius:999px;font-size:11px;white-space:nowrap;box-sizing:border-box;";
  const style = color
    ? `${base}border-color:${color};color:${color};`
    : `${base}color:var(--color-muted-foreground,#737373);`;
  const size = options.small ? " chat-tag-chip--sm" : "";
  const remove = options.removable
    ? `<button class="chat-tag-remove" type="button" data-tag-remove="${escapeHtml(tag.id)}" aria-label="移除标签" style="background:none;border:0;padding:0 0 0 2px;margin:0;cursor:pointer;color:inherit;font-size:13px;line-height:1;">×</button>`
    : "";
  return `<span class="chat-tag-chip${size}" data-tag-id="${escapeHtml(tag.id)}" style="${style}">#${escapeHtml(tag.name)}${remove}</span>`;
};

const ensureHost = (): HTMLElement => {
  const existing = document.getElementById("popup");
  if (existing) return existing;
  const host = document.createElement("div");
  host.id = "popup";
  document.body.appendChild(host);
  return host;
};

/**
 * 打开标签编辑弹窗。
 *
 * @param dialogueId 当前对话 id
 * @param currentTagIds 当前对话已有的标签 id
 * @returns 保存成功时 `{ confirmed: true, tags }`（tags 为保存后的对话标签）
 */
export async function openTagDialog(
  dialogueId: string,
  currentTagIds: string[],
): Promise<TagDialogResult> {
  const host = ensureHost();
  const selected = new Set(currentTagIds);
  let tags: DialogueTag[] = [];

  try {
    tags = await listTags();
  } catch (error) {
    console.warn("[tag_dialog] 读取标签列表失败:", error);
  }

  const pickerHtml = () =>
    tags.length === 0
      ? `<p class="font-size-12 text-muted-foreground">暂无标签，可在下方输入名称创建。</p>`
      : tags
        .map((tag) => {
          const active = selected.has(tag.id);
          return `<button class="vg-btn btn-size-xs${
            active ? " btn-type-brand" : ""
          }" type="button" data-tag-pick="${escapeHtml(tag.id)}" aria-pressed="${
            active ? "true" : "false"
          }">#${escapeHtml(tag.name)}</button>`;
        })
        .join("");

  host.innerHTML = `
<section class="vg-dialog-box" data-dialog="tag-editor">
  <div class="vg-dialog" role="dialog" aria-modal="true" aria-label="会话标签">
    <div class="vg-dialog-header">会话标签</div>
    <div class="vg-dialog-body">
      <p class="font-size-12 text-muted-foreground mb-12">选择要关联到当前对话的标签，点击即可切换。</p>
      <div class="flex flex-wrap items-center gap-2" id="chat-tag-picker">${pickerHtml()}</div>
      <div class="flex items-center gap-2">
        <input class="vg-input input-size-sm" id="chat-tag-new-input" type="text"
               maxlength="24" placeholder="新建标签名称…" autocomplete="off">
        <button class="vg-btn btn-size-sm" type="button" id="chat-tag-new-btn">创建</button>
      </div>
      <p class="font-size-12" id="chat-tag-msg" style="min-height:16px;margin:2px 0 0;color:#e40014"></p>
    </div>
    <div class="vg-dialog-footer">
      <button class="vg-btn btn-type-brand" type="button" id="chat-tag-save">保存</button>
      <button class="vg-btn" type="button" id="chat-tag-cancel">取消</button>
    </div>
  </div>
</section>`;

  const picker = host.querySelector<HTMLElement>("#chat-tag-picker") as HTMLElement;
  const newInput = host.querySelector<HTMLInputElement>("#chat-tag-new-input") as HTMLInputElement;
  const newBtn = host.querySelector<HTMLButtonElement>("#chat-tag-new-btn") as HTMLButtonElement;
  const saveBtn = host.querySelector<HTMLButtonElement>("#chat-tag-save") as HTMLButtonElement;
  const cancelBtn = host.querySelector<HTMLButtonElement>("#chat-tag-cancel") as HTMLButtonElement;
  const msgNode = host.querySelector<HTMLElement>("#chat-tag-msg") as HTMLElement;
  const dialog = host.querySelector<HTMLElement>("[data-dialog]") as HTMLElement;

  const setMsg = (text: string) => {
    msgNode.textContent = text;
  };
  const repaint = () => {
    picker.innerHTML = pickerHtml();
  };

  return await new Promise<TagDialogResult>((resolve) => {
    let finished = false;

    const close = (confirmed: boolean, resultTags: DialogueTag[] = []) => {
      if (finished) return;
      finished = true;
      document.removeEventListener("keydown", onKeydown);
      host.innerHTML = "";
      resolve({ confirmed, tags: resultTags });
    };

    const onKeydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close(false);
    };
    document.addEventListener("keydown", onKeydown);

    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) close(false);
    });

    picker.addEventListener("click", (event) => {
      const btn = (event.target as HTMLElement | null)?.closest<HTMLElement>(
        "[data-tag-pick]",
      );
      if (!btn) return;
      const id = btn.getAttribute("data-tag-pick") || "";
      if (!id) return;
      if (selected.has(id)) selected.delete(id);
      else selected.add(id);
      repaint();
    });

    const createFromInput = async () => {
      const name = newInput.value.trim();
      if (!name) {
        setMsg("请输入标签名称");
        newInput.focus();
        return;
      }
      if (name.length > 24) {
        setMsg("标签名称最多 24 个字符");
        return;
      }
      setMsg("");
      newBtn.disabled = true;
      try {
        const tag = await createTag(name);
        if (!tag.id) throw new Error("创建标签失败");
        if (!tags.some((item) => item.id === tag.id)) {
          tags = [...tags, tag];
        }
        selected.add(tag.id);
        newInput.value = "";
        repaint();
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        setMsg(message || "创建标签失败，请稍后重试");
      } finally {
        newBtn.disabled = false;
        newInput.focus();
      }
    };

    newBtn.addEventListener("click", () => void createFromInput());
    newInput.addEventListener("keydown", (event) => {
      if (event.isComposing) return;
      if (event.key === "Enter") {
        event.preventDefault();
        void createFromInput();
      }
    });

    saveBtn.addEventListener("click", async () => {
      setMsg("");
      saveBtn.disabled = true;
      cancelBtn.disabled = true;
      try {
        const updated = await setDialogueTags(dialogueId, [...selected]);
        close(true, updated);
      } catch (error) {
        saveBtn.disabled = false;
        cancelBtn.disabled = false;
        const message = error instanceof Error ? error.message : String(error);
        setMsg(message || "保存标签失败，请稍后重试");
      }
    });
    cancelBtn.addEventListener("click", () => close(false));

    newInput.focus();
  });
}
