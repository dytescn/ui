// rout/chat_form.ts
import { chat_form_tpl } from "../templates.ts";
import { pickAndStoreFile, type Attachment } from "../apis/attachments.ts";
import { sendMessage } from "../apis/cloud.ts";
import {
  getModelOptions,
  getPreferredModelId,
  syncSelectedModel,
  type ModelOption,
} from "../apis/models.ts";
import { appendMessage } from "./render_msg.ts";
import { initChatInput } from "../utils/input_watch.ts";
import { init_slidebar } from "./slidebar.ts";
import { tpl_alert } from "@funxdata/template/uicomps";
import { showAlert } from "../utils/dialog.ts";
import { navigate } from "../utils/nav.ts";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

/**
 * 初始化聊天输入框。
 * 会话创建、消息入库、模型调用全部由 chatllm 的 chat 接口完成。
 */
export const chat_form_init = (uid: string = "") => {
  const footer = document.querySelector("#chat-footer") as HTMLElement;
  if (!footer) return console.warn("[chat_form] #chat-footer 不存在");
  footer.innerHTML = TplToHtml.renderString(chat_form_tpl, { uid });

  // ---------- 附件：sysinfo.choose_file + ostfil.storage（SSE） ----------
  const attachments: Attachment[] = [];
  const attachmentsNode = footer.querySelector(
    "[data-chat-attachments]",
  ) as HTMLElement | null;
  const addAttachmentBtn = footer.querySelector(
    "[data-chat-action=\"attach\"]",
  ) as HTMLButtonElement | null;
  let pickingAttachment = false;

  const formatSize = (size: number): string => {
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / 1024 / 1024).toFixed(1)} MB`;
  };

  const renderAttachments = () => {
    if (!attachmentsNode) return;
    attachmentsNode.innerHTML = "";
    attachments.forEach((item, index) => {
      const card = document.createElement("div");
      card.className =
        "tpl-chat-attachment flex items-center gap-2 p-2 border rounded-lg";
      card.title = item.path;

      const icon = document.createElement("i");
      icon.className = "vg-icon icon-file-info";
      icon.setAttribute("aria-hidden", "true");

      const name = document.createElement("span");
      name.className = "text-sm";
      name.textContent = item.name;

      const size = document.createElement("span");
      size.className = "font-size-12 text-muted-foreground";
      size.textContent = formatSize(item.size);

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "vg-btn btn-icons btn-size-sm";
      remove.setAttribute("aria-label", "移除附件");
      remove.innerHTML = '<i class="vg-icon icon-close" aria-hidden="true"></i>';
      remove.addEventListener("click", () => {
        attachments.splice(index, 1);
        renderAttachments();
      });

      card.append(icon, name, size, remove);
      attachmentsNode.appendChild(card);
    });
  };

  if (addAttachmentBtn) {
    addAttachmentBtn.addEventListener("click", async () => {
      if (pickingAttachment) return;
      pickingAttachment = true;
      addAttachmentBtn.disabled = true;
      try {
        const item = await pickAndStoreFile();
        if (item) {
          attachments.push(item);
          renderAttachments();
        }
      } catch (err) {
        console.error("[chat_form] 选择附件失败:", err);
        const msg = err instanceof Error ? err.message : String(err);
        await showAlert("选择附件失败", msg || "未知错误");
      } finally {
        pickingAttachment = false;
        addAttachmentBtn.disabled = false;
      }
    });
  }

  // ---------- 模型选择（plugin_lib.get_plugins） ----------
  const modelDropdown = footer.querySelector("[data-chat-model-dropdown]") as HTMLElement | null;
  const modelButton = footer.querySelector('[data-chat-action="model"]') as HTMLButtonElement | null;
  const modelNameEl = footer.querySelector("[data-chat-model-name]") as HTMLElement | null;
  const modelListEl = footer.querySelector("[data-chat-model-list]") as HTMLElement | null;
  let currentModel: ModelOption = { id: "", name: "模型", meta: "" };
  let modelOptions: ModelOption[] = [];
  try {
    const saved = JSON.parse(localStorage.getItem("chat_ui.model") || "null");
    if (saved && typeof saved.name === "string") currentModel = saved;
  } catch {
    // 忽略本地存储解析失败
  }

  const setModelOpen = (open: boolean) => {
    if (!modelListEl || !modelButton) return;
    modelListEl.classList.toggle("hide", !open);
    modelButton.setAttribute("aria-expanded", String(open));
  };

  const updateModelLabel = () => {
    if (modelNameEl) modelNameEl.textContent = currentModel.name || "模型";
  };

  const renderModelOptions = () => {
    if (!modelListEl) return;
    modelListEl.innerHTML = "";
    for (const model of modelOptions) {
      const li = document.createElement("li");
      li.className = "vg-dropdowns-li" + (model.id === currentModel.id ? " select" : "");
      li.setAttribute("data-model", model.id);
      li.setAttribute("role", "menuitem");
      const name = document.createElement("span");
      name.textContent = model.name;
      li.appendChild(name);
      if (model.meta) {
        const meta = document.createElement("span");
        meta.className = "font-size-12 text-muted-foreground";
        meta.textContent = model.meta;
        li.appendChild(meta);
      }
      li.addEventListener("click", () => {
        currentModel = model;
        try {
          localStorage.setItem("chat_ui.model", JSON.stringify(model));
        } catch {
          // 忽略隐私模式下的存储失败
        }
        updateModelLabel();
        renderModelOptions();
        setModelOpen(false);
        // 同步到设置 ai_supplier（与基础配置的模型选择保持对应）
        void syncSelectedModel(model.id);
      });
      modelListEl.appendChild(li);
    }
  };

  if (modelDropdown && modelButton && modelListEl) {
    updateModelLabel();
    modelButton.addEventListener("click", (e) => {
      e.stopPropagation();
      setModelOpen(modelListEl.classList.contains("hide"));
    });
    const closeOnOutside = (e: MouseEvent) => {
      if (!modelDropdown.isConnected) {
        document.removeEventListener("click", closeOnOutside);
        return;
      }
      if (!modelDropdown.contains(e.target as Node)) setModelOpen(false);
    };
    // 路由重新进入时移除旧监听，避免叠加
    // deno-lint-ignore no-explicit-any
    const g = globalThis as any;
    if (g.__chatFormOutsideHandler) {
      document.removeEventListener("click", g.__chatFormOutsideHandler);
    }
    g.__chatFormOutsideHandler = closeOnOutside;
    document.addEventListener("click", closeOnOutside);
    getModelOptions().then(async (options) => {
      modelOptions = options;
      const hasCurrent = Boolean(currentModel.id) &&
        options.some((o) => o.id === currentModel.id);
      if (!hasCurrent) {
        // 优先恢复设置中的模型选择（基础配置 → AI 对话供应商），否则取第一个
        const preferredId = await getPreferredModelId();
        const preferred = options.find((o) => o.id === preferredId) ?? options[0];
        if (preferred) {
          currentModel = preferred;
          try {
            localStorage.setItem("chat_ui.model", JSON.stringify(currentModel));
          } catch {
            // 忽略存储失败
          }
        }
      }
      updateModelLabel();
      renderModelOptions();
    });
  }

  const isFirstSend = !uid;

  /** 插件缺失类错误统一提示“插件为空”，不暴露底层 dlopen 细节。 */
  const describeSendError = (err: unknown): string => {
    const raw = err instanceof Error ? err.message : String(err);
    if (
      /libsiliconflow|siliconflow chat failed|加载 .*\.dll 失败|Plugin Not Found|插件/i
        .test(raw)
    ) {
      return "插件为空，请先安装或选择聊天插件";
    }
    return `发送失败：${raw || "未知错误，请检查 chatllm / 模型配置"}`;
  };

  /** 首次发送没有消息列表，在输入框上方显示错误。 */
  const showInlineError = (text: string) => {
    const footer = document.querySelector("#chat-footer");
    if (!footer) return;
    let node = document.getElementById("chat-send-error");
    if (!node) {
      node = document.createElement("div");
      node.id = "chat-send-error";
      footer.parentElement?.insertBefore(node, footer);
    }
    node.innerHTML = TplToHtml.renderString(tpl_alert, {
      variant: "error",
      message: text,
    });
  };

  const clearInlineError = () => {
    document.getElementById("chat-send-error")?.remove();
  };

  const handleSend = async (text: string) => {
    clearInlineError();
    // 首次发送：chatllm 自动新建对话，成功后跳转到该对话。
    if (!uid) {
      const reply = await sendMessage("", text, {
        title: text.slice(0, 30),
        pluginUuid: currentModel.id || undefined,
      });
      navigate(`/chat?uid=${reply.uuid}`);
      return;
    }

    // 续聊：先把用户消息放进 DOM，再等 chatllm 返回 assistant 回复。
    appendMessage({
      role: "user",
      content: text,
      html: undefined,
      messageId: `local-user-${Date.now()}`,
    });

    const reply = await sendMessage(uid, text, {
      pluginUuid: currentModel.id || undefined,
    });

    appendMessage({
      role: "assistant",
      content: reply.content,
      html: reply.content_html || undefined,
      messageId: `local-assistant-${Date.now()}`,
    });

    init_slidebar(uid);
  };

  initChatInput(footer, {
    onSend: async (text) => {
      try {
        await handleSend(text);
      } catch (err) {
        console.error("[chat_form] 发送失败，详细错误:", err);
        const errorMsg = describeSendError(err);
        if (isFirstSend) {
          showInlineError(errorMsg);
        } else {
          appendMessage({
            role: "assistant",
            content: errorMsg,
            messageId: "error-" + Date.now(),
          });
        }
        throw err;
      }
    },
  });
};
