// utils/input_watch.ts

export interface ChatInputOptions {
  onSend: (text: string) => Promise<void> | void;
  /** 除文字外是否还有其他可发送内容（例如附件）。 */
  canSend?: () => boolean;
}

export function initChatInput(container: HTMLElement, options: ChatInputOptions) {
  const { onSend } = options;

  const root = container.querySelector(".tpl-chat-composer") as HTMLElement | null;
  const sendBtn = container.querySelector('[data-chat-action="send"]') as HTMLButtonElement | null;
  const input = container.querySelector("[data-chat-input]") as HTMLTextAreaElement | null;

  if (!root || !sendBtn || !input) {
    console.warn("[input_watch] 必要的输入元素缺失");
    return { refresh: () => {} };
  }

  const maxHeight = Number(input.dataset.chatMaxHeight || 220);

  const getText = () => input.value.trim();
  const hasContent = () => getText().length > 0 || Boolean(options.canSend?.());

  const autosize = () => {
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, maxHeight)}px`;
    input.style.overflowY = input.scrollHeight > maxHeight ? "auto" : "hidden";
  };

  let isSending = false;

  const setSending = (sending: boolean) => {
    isSending = sending;
    if (sending) {
      root.dataset.sending = "1";
      sendBtn.setAttribute("data-state", "sending");
      sendBtn.setAttribute("aria-label", "任务执行中，请稍候");
      sendBtn.setAttribute("title", "任务执行中，请稍候");
    } else {
      delete root.dataset.sending;
      sendBtn.removeAttribute("data-state");
      sendBtn.setAttribute("aria-label", "发送消息");
      sendBtn.setAttribute("title", "发送消息");
    }
    updateSendButton();
  };

  const updateSendButton = () => {
    // 任务执行期间只允许继续输入，不允许再次发送。
    sendBtn.disabled = isSending || !hasContent();
  };

  const clearInput = () => {
    input.value = "";
    autosize();
    input.focus();
    updateSendButton();
  };

  const send = async () => {
    if (isSending) return;
    const text = getText();
    if (!hasContent()) return;

    // 发送后立即清空输入框并进入执行状态：用户可以继续输入，但要等任务结束后才能再次发送。
    setSending(true);
    clearInput();

    try {
      await onSend(text);
    } catch (err) {
      console.error("[input_watch] 发送失败:", err);
    } finally {
      setSending(false);
      input.focus();
    }
  };

  input.addEventListener("keydown", (e: KeyboardEvent) => {
    if (e.isComposing) return;
    if (e.key !== "Enter") return;

    if (e.shiftKey) return;
    e.preventDefault();
    if (!isSending) void send();
  });

  input.addEventListener("input", () => {
    autosize();
    updateSendButton();
  });

  sendBtn.addEventListener("click", () => {
    if (!isSending) void send();
  });

  root.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!isSending) void send();
  });

  autosize();
  updateSendButton();

  return {
    refresh: () => {
      autosize();
      updateSendButton();
    },
  };
}
