import type { Tpl } from "@funxdata/pages/tplstype";
import { tpl_dialog_alert, tpl_dialog_confirm } from "@funxdata/template/uicomps";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

/** 页面内错误对话框，替代阻塞式 alert()。 */
export async function showAlert(title: string, message: string): Promise<void> {
  const html = await TplToHtml.renderString(tpl_dialog_alert, { title, message });
  const wrapper = document.createElement("div");
  wrapper.innerHTML = html;
  const dialogBox = wrapper.firstElementChild as HTMLElement | null;
  if (!dialogBox) return;
  document.body.appendChild(dialogBox);
  return new Promise((resolve) => {
    const btn = dialogBox.querySelector(
      '[data-dialog-action="confirm"]',
    ) as HTMLButtonElement | null;
    const close = () => {
      dialogBox.remove();
      resolve();
    };
    if (btn) btn.addEventListener("click", close);
    else close();
  });
}

/** 页面内确认对话框，返回 true 表示用户确认。 */
export async function showConfirm(
  title: string,
  message: string,
  danger = true,
): Promise<boolean> {
  const html = await TplToHtml.renderString(tpl_dialog_confirm, {
    title,
    message,
    danger,
  });
  const wrapper = document.createElement("div");
  wrapper.innerHTML = html;
  const dialogBox = wrapper.firstElementChild as HTMLElement | null;
  if (!dialogBox) return false;
  document.body.appendChild(dialogBox);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: boolean) => {
      if (settled) return;
      settled = true;
      dialogBox.remove();
      resolve(value);
    };
    const confirmBtn = dialogBox.querySelector(
      '[data-dialog-action="confirm"]',
    ) as HTMLButtonElement | null;
    const cancelBtn = dialogBox.querySelector(
      '[data-dialog-action="cancel"]',
    ) as HTMLButtonElement | null;
    confirmBtn?.addEventListener("click", () => finish(true));
    cancelBtn?.addEventListener("click", () => finish(false));
    if (!confirmBtn && !cancelBtn) finish(false);
  });
}
