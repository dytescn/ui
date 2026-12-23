import { openDialog } from "@funxdata/template/uicomps";

function dialogHost(): HTMLElement {
  const popup = document.getElementById("popup");
  if (popup) return popup;
  const host = document.createElement("div");
  document.body.appendChild(host);
  return host;
}

/** 页面内错误对话框，替代阻塞式 alert()。 */
export async function showAlert(title: string, message: string): Promise<void> {
  await openDialog(dialogHost(), { kind: "alert", title, message });
}

/** 页面内确认对话框，返回 true 表示用户确认。 */
export async function showConfirm(
  title: string,
  message: string,
  danger = true,
): Promise<boolean> {
  const result = await openDialog(dialogHost(), {
    kind: "confirm",
    title,
    message,
    danger,
  });
  return result.confirmed;
}
