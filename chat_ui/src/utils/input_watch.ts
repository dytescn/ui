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

  const updateSendButton = () => {
    sendBtn.disabled = !hasContent();
  };

  const clearInput = () => {
    input.value = "";
    autosize();
    input.focus();
    updateSendButton();
  };

  let isSending = false;

  const send = async () => {
    if (isSending) return;
    const text = getText();
    if (!hasContent()) return;

    isSending = true;
    sendBtn.disabled = true;
    sendBtn.setAttribute("data-state", "sending");

    try {
      await onSend(text);
      clearInput();
    } catch (err) {
      console.error("[input_watch] 发送失败:", err);
    } finally {
      isSending = false;
      sendBtn.removeAttribute("data-state");
      updateSendButton();
      input.focus();
    }
  };

  input.addEventListener("keydown", (e: KeyboardEvent) => {
    if (e.isComposing) return;
    if (e.key !== "Enter") return;

    if (e.shiftKey) return;
    e.preventDefault();
    send();
  });

  input.addEventListener("input", () => {
    autosize();
    updateSendButton();
  });

  sendBtn.addEventListener("click", () => {
    send();
  });

  root.addEventListener("submit", (e) => {
    e.preventDefault();
    send();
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
