// rout/chat_form.ts
import {
  tpl_alert,
  tpl_chat_form as chat_form_tpl,
} from "@funxdata/template/uicomps";
import {
  deleteStoredFile,
  pickAndStoreFile,
  storeFile,
  type Attachment,
} from "../apis/attachments.ts";
import { sendMessage, type ChatReply, type OutgoingFile } from "../apis/cloud.ts";
import {
  buildDevicePrompt,
  extractBashCommands,
  formatBashResult,
  getDeviceContext,
  isDangerousCommand,
  resolveDeviceUuidByDialogue,
  runDeviceSsh,
  saveDeviceDialogue,
  type BashExecResult,
  type DeviceRecord,
} from "../apis/device_chat.ts";
import { appendMessage, removeMessage, updateMessage } from "./render_msg.ts";
import { chat_msg_open } from "./chat_msg.ts";
import {
  getChatTaskStatus,
  startChatTask,
  type ChatTask,
} from "../apis/tasks.ts";
import {
  get_task_view_uid,
  monitor_task,
  set_task_view_uid,
} from "./task_monitor.ts";
import { removeTaskCard } from "./task_view.ts";
import type { ChatFlow } from "../apis/flow.ts";
import { initChatInput } from "../utils/input_watch.ts";
import { reload_slidebar } from "./slidebar.ts";
import { showAlert, showConfirm } from "../utils/dialog.ts";
import { get_current_chat_uid, open_chat_session } from "./session.ts";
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

  let currentUid = uid;
  let deviceParam = "";
  let presetTitle = "";
  let deviceRecordPromise: Promise<DeviceRecord | null> | null = null;

  const readLocationContext = () => {
    const params = new URLSearchParams(globalThis.location.search);
    deviceParam = params.get("device") || "";
    presetTitle = params.get("title") || "";
  };
  readLocationContext();

  /** 解析当前对话绑定的设备；读取失败时返回仅含 uuid 的最小上下文。 */
  const resolveDevice = async (): Promise<DeviceRecord | null> => {
    if (deviceRecordPromise) return await deviceRecordPromise;
    deviceRecordPromise = (async () => {
      let uuid = deviceParam.trim();
      if (!uuid && currentUid) {
        uuid = await resolveDeviceUuidByDialogue(currentUid);
      }
      if (!uuid) return null;
      try {
        return await getDeviceContext(uuid);
      } catch (error) {
        console.warn("[chat_form] 读取设备信息失败:", error);
        return { uuid };
      }
    })();
    return await deviceRecordPromise;
  };

  // ---------- 附件：sysinfo.choose_file + ostfil.storage（SSE） ----------
  const attachments: Attachment[] = [];
  const attachmentsNode = footer.querySelector(
    "[data-chat-attachments]",
  ) as HTMLElement | null;
  const addAttachmentBtn = footer.querySelector(
    "[data-chat-action=\"attach\"]",
  ) as HTMLButtonElement | null;
  const composer = footer.querySelector(".tpl-chat-composer") as HTMLElement | null;
  let pickingAttachment = false;
  let inputController: { refresh: () => void } | null = null;

  const formatSize = (size: number): string => {
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / 1024 / 1024).toFixed(1)} MB`;
  };

  const renderAttachments = () => {
    if (attachmentsNode) {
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
        const [removed] = attachments.splice(index, 1);
        renderAttachments();
        // 移除卡片时同步清理 ostfil 存储，避免 storage/<uuid>/ 残留。
        if (removed?.uuid) {
          void deleteStoredFile(removed.uuid).catch((err) => {
            console.warn("[chat_form] 清理附件存储失败:", err);
          });
        }
      });

        card.append(icon, name, size, remove);
        attachmentsNode.appendChild(card);
      });
    }
    inputController?.refresh();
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

  // ---------- 拖拽上传附件 ----------
  /** 高亮输入区：拖动文件进入 / 离开 / 释放时调用。 */
  const setDragging = (active: boolean) => {
    composer?.classList.toggle("is-dragover", active);
  };

  /** 把本地文件路径逐个交给 ostfil 存储，与点击附件按钮走同一条链路。 */
  const addStoredPaths = async (paths: string[]) => {
    if (paths.length === 0) return;
    for (const path of paths) {
      try {
        const item = await storeFile(path);
        attachments.push(item);
        renderAttachments();
      } catch (err) {
        console.error("[chat_form] 拖拽上传附件失败:", err);
        const msg = err instanceof Error ? err.message : String(err);
        await showAlert("上传附件失败", `${path}\n${msg || "未知错误"}`);
      }
    }
  };

  // Piksel 桌面端接管系统文件拖放后派发的事件：携带真实本地路径。
  window.addEventListener("piksel:drag-drop", (event) => {
    const detail = (event as CustomEvent<{ kind?: string; paths?: string[] }>).detail;
    if (!detail) return;
    if (detail.kind === "enter") {
      setDragging(true);
    } else if (detail.kind === "leave") {
      setDragging(false);
    } else if (detail.kind === "drop") {
      setDragging(false);
      void addStoredPaths(detail.paths ?? []);
    }
  });

  // 浏览器预览等非 Piksel 环境的兜底：标准 HTML5 拖放（File 对象带 path 时可用）。
  const hasFiles = (event: DragEvent) =>
    Array.from(event.dataTransfer?.types ?? []).includes("Files");
  footer.addEventListener("dragover", (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    setDragging(true);
  });
  footer.addEventListener("dragleave", (event) => {
    if (!hasFiles(event)) return;
    setDragging(false);
  });
  footer.addEventListener("drop", (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    setDragging(false);
    const files = Array.from(event.dataTransfer?.files ?? []);
    const paths = files
      .map((file) => (file as File & { path?: string }).path)
      .filter((path): path is string => typeof path === "string" && path.length > 0);
    if (paths.length > 0) {
      void addStoredPaths(paths);
    } else if (files.length > 0) {
      void showAlert("上传附件失败", "当前环境无法读取文件路径，请使用附件按钮选择文件");
    }
  });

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

  /** 当前附件 → 随消息发送的 ostfil 元数据（不发送本机路径）。 */
  const outgoingFiles = () =>
    attachments.map(({ uuid, name, size, extra, path }) => ({
      uuid,
      name,
      size,
      extra,
      path,
    }));

  /** 只移除本次已发送的附件，保留任务执行期间新添加的附件。 */
  const clearAttachments = (sentFiles?: OutgoingFile[]) => {
    if (!sentFiles) {
      attachments.splice(0, attachments.length);
      renderAttachments();
      return;
    }
    const sentKeys = new Set(
      sentFiles.map((file) => file.uuid || file.path || file.name).filter(Boolean),
    );
    for (let i = attachments.length - 1; i >= 0; i--) {
      const item = attachments[i];
      const key = item.uuid || item.path || item.name;
      if (key && sentKeys.has(key)) attachments.splice(i, 1);
    }
    renderAttachments();
  };

  let localMessageSeq = 0;
  const nextLocalId = (prefix: string) =>
    `${prefix}-${Date.now()}-${++localMessageSeq}`;

  const showAssistant = (content: string, html?: string, flow?: ChatFlow) => {
    appendMessage({
      role: "assistant",
      content,
      html: html || undefined,
      flow,
      messageId: nextLocalId("local-assistant"),
    });
  };

  /** 设备执行结果 → 工具卡片的输出文本（stdout / stderr / 截断提示）。 */
  const formatToolOutput = (result: BashExecResult): string => {
    const parts: string[] = [];
    const stdout = (result.stdout || "").replace(/\s+$/, "");
    const stderr = (result.stderr || "").replace(/\s+$/, "");
    parts.push(stdout || "（无输出）");
    if (stderr) parts.push(`stderr:\n${stderr}`);
    if (result.stdout_truncated || result.stderr_truncated) {
      parts.push(
        `（输出被截断：stdout_truncated=${Boolean(result.stdout_truncated)}，stderr_truncated=${
          Boolean(result.stderr_truncated)
        }）`,
      );
    }
    return parts.join("\n\n");
  };

  /** 设备对话执行闭环：提取模型回复里的 ```bash 代码块，交给 device_ops 的
   * ssh_exec 在真实设备上执行，再把结果发回模型继续判断（最多 3 轮）。
   * 高风险命令执行前需要用户确认。
   */
  const runDeviceExecutionLoop = async (
    sessionId: string,
    deviceUuid: string,
    firstReply: ChatReply,
  ) => {
    let currentContent = firstReply.content || "";
    let currentHtml = firstReply.content_html || undefined;
    showAssistant(currentContent, currentHtml, firstReply.flow);

    for (let round = 0; round < 3; round++) {
      const commands = extractBashCommands(currentContent);
      if (commands.length === 0) break;
      if (!deviceUuid) {
        showAssistant("未识别到设备编号，无法通过 SSH 执行命令。");
        break;
      }

      const resultBlocks: string[] = [];
      let cancelled = false;
      for (const command of commands) {
        if (isDangerousCommand(command)) {
          const confirmed = await showConfirm(
            "确认远程执行高风险命令",
            `即将通过 SSH 在目标设备上执行以下命令：\n${command}\n\n关机、重启、删除或停服务等操作可能中断设备使用，确定继续吗？`,
            true,
          );
          if (!confirmed) {
            cancelled = true;
            showAssistant(`已取消执行高风险命令：\n\n\`\`\`bash\n${command}\n\`\`\``);
            break;
          }
        }
        const toolId = nextLocalId("local-ssh-tool");
        appendMessage({
          role: "tool",
          content: "",
          messageId: toolId,
          tool: {
            title: "SSH 执行",
            command,
            status: "running",
            meta: "执行中…",
          },
        });
        try {
          const result = await runDeviceSsh(deviceUuid, command);
          const text = formatBashResult(command, result);
          resultBlocks.push(text);
          updateMessage(toolId, {
            role: "tool",
            content: "",
            messageId: toolId,
            tool: {
              title: "SSH 执行",
              command,
              output: formatToolOutput(result),
              status: result.exit_code === 0 ? "ok" : "error",
              meta: `exit_code ${result.exit_code}`,
            },
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          resultBlocks.push(`[命令执行失败] ${message}`);
          updateMessage(toolId, {
            role: "tool",
            content: "",
            messageId: toolId,
            tool: {
              title: "SSH 执行",
              command,
              output: message || "执行失败",
              status: "error",
              meta: "执行失败",
            },
          });
        }
      }
      if (cancelled) break;
      if (resultBlocks.length === 0) break;

      const loadingId = nextLocalId("local-ssh-loading");
      appendMessage({
        role: "assistant",
        content: "正在根据执行结果继续…",
        messageId: loadingId,
        pending: true,
      });
      try {
        const next = await sendMessage(
          sessionId,
          `[device_ops ssh_exec 执行结果]\n${
            resultBlocks.join("\n\n")
          }\n\n请根据执行结果继续：如果还需要执行命令，只输出 \`\`\`bash 代码块；否则给出最终结论。`,
          {},
        );
        removeMessage(loadingId);
        currentContent = next.content || "";
        currentHtml = next.content_html || undefined;
        showAssistant(currentContent, currentHtml, next.flow);
      } catch (error) {
        removeMessage(loadingId);
        const message = error instanceof Error ? error.message : String(error);
        showAssistant(`继续执行失败：${message}`);
        break;
      }
    }
  };

  /** 普通对话的异步任务发送：后台执行 + 实时过程卡片 + 完成后刷新消息。 */
  const runTaskSend = async (params: {
    uid: string;
    text: string;
    sendText: string;
    files: OutgoingFile[];
    title: string;
  }): Promise<void> => {
    const { uid, text, sendText, files, title } = params;
    appendMessage({
      role: "user",
      content: text,
      html: undefined,
      files,
      messageId: `local-user-${Date.now()}`,
    });

    let started: { task_id: string; uuid: string; created: boolean };
    try {
      started = await startChatTask({
        prompt: sendText,
        ...(uid ? { uuid: uid, show_status: 1 } : { title }),
        ...(files.length > 0 ? { files } : {}),
      });
    } catch (error) {
      // 旧版 chatllm（无 task_start）回退到同步发送，保证兼容。
      console.warn("[chat_form] task_start 不可用，回退同步发送:", error);
      const loadingId = `local-loading-${Date.now()}`;
      appendMessage({
        role: "assistant",
        content: "正在思考…",
        messageId: loadingId,
        pending: true,
      });
      try {
        const reply = await sendMessage(uid, sendText, {
          title,
          files,
          ...(uid ? { showStatus: 1 } : {}),
        });
        removeMessage(loadingId);
        if (!uid) {
          const nextParams = new URLSearchParams();
          nextParams.set("uid", reply.uuid);
          await open_chat_session(reply.uuid, `/chat?${nextParams.toString()}`);
        } else {
          appendMessage({
            role: "assistant",
            content: reply.content,
            html: reply.content_html || undefined,
            flow: reply.flow,
            messageId: `local-assistant-${Date.now()}`,
          });
        }
        clearAttachments(files);
        void reload_slidebar();
      } catch (err) {
        removeMessage(loadingId);
        throw err;
      }
      return;
    }

    const dialogueId = started.uuid;
    if (!uid) {
      // 首条消息：不重建消息区，只同步当前会话地址与运行指示，便于切换后恢复。
      currentUid = dialogueId;
      try {
        const nextParams = new URLSearchParams(globalThis.location.search);
        nextParams.set("uid", dialogueId);
        if (deviceParam) nextParams.set("device", deviceParam);
        globalThis.history.replaceState(
          globalThis.history.state,
          "",
          `/chat?${nextParams.toString()}`,
        );
      } catch (error) {
        console.warn("[chat_form] 更新地址失败:", error);
      }
      set_task_view_uid(dialogueId);
    }
    clearAttachments(files);
    void reload_slidebar();

    const initial = await getChatTaskStatus({ task_id: started.task_id })
      .catch(() => null);
    const skeleton: ChatTask = initial ?? {
      task_id: started.task_id,
      dialogue_id: dialogueId,
      status: "running",
      stage: "queued",
      steps: [],
    };

    await new Promise<void>((resolve) => {
      monitor_task(skeleton, {
        onFinish: (finished) => {
          removeTaskCard(finished.task_id);
          const viewing = get_task_view_uid() === dialogueId ||
            get_current_chat_uid() === dialogueId;
          try {
            if (finished.status === "error") {
              if (viewing) {
                appendMessage({
                  role: "assistant",
                  content: `执行失败：${finished.error || "请稍后重试"}`,
                  messageId: `error-${Date.now()}`,
                });
              }
              void reload_slidebar();
              resolve();
              return;
            }
            if (viewing) {
              // 从 chatllm 拉取最终消息（含 flow 摘要）并刷新消息区。
              void chat_msg_open(dialogueId)
                .then(() => {
                  void reload_slidebar();
                })
                .catch((error) => {
                  console.error("[chat_form] 刷新消息失败:", error);
                })
                .finally(() => resolve());
            } else {
              void reload_slidebar();
              resolve();
            }
          } catch (error) {
            console.error("[chat_form] 任务完成处理失败:", error);
            resolve();
          }
        },
      });
    });
  };

  const handleSend = async (text: string) => {
    clearInlineError();
    const uid = currentUid;
    const files = outgoingFiles();
    const device = await resolveDevice().catch((error) => {
      console.warn("[chat_form] 解析设备上下文失败:", error);
      return null;
    });
    // 设备对话把设备上下文与 bash 执行规则随需求一起发给模型。
    const sendText = device ? buildDevicePrompt(device, text) : text;

    // 普通对话：走 chatllm 异步任务（后台执行 + 实时处理过程，页面切换不打断）。
    if (!device) {
      const title = text.slice(0, 30) || files[0]?.name || "新对话";
      await runTaskSend({ uid, text, sendText, files, title });
      return;
    }

    // 首次发送：chatllm 自动新建对话，成功后页内切换到该对话。
    if (!uid) {
      const title = (device ? presetTitle.trim() : "") || text.slice(0, 30) ||
        files[0]?.name || "新对话";
      appendMessage({
        role: "user",
        content: text,
        html: undefined,
        files,
        messageId: `local-user-${Date.now()}`,
      });
      const loadingId = `local-loading-${Date.now()}`;
      appendMessage({
        role: "assistant",
        content: "正在思考…",
        messageId: loadingId,
        pending: true,
      });
      try {
        const reply = await sendMessage("", sendText, {
          title,
          files,
          displayPrompt: device ? text : undefined,
        });
        removeMessage(loadingId);
        if (device?.uuid) {
          await saveDeviceDialogue(device.uuid, reply.uuid);
        }
        if (device) {
          await runDeviceExecutionLoop(reply.uuid, device.uuid || "", reply);
        }
        const nextParams = new URLSearchParams();
        nextParams.set("uid", reply.uuid);
        if (device?.uuid) nextParams.set("device", device.uuid);
        if (device && presetTitle.trim()) nextParams.set("title", presetTitle.trim());
        // 页内切换：不整页刷新，只加载新对话的消息与顶栏。
        await open_chat_session(reply.uuid, `/chat?${nextParams.toString()}`);
        void reload_slidebar();
      } catch (err) {
        removeMessage(loadingId);
        throw err;
      }
      return;
    }

    // 续聊：先把用户消息（含附件）放进 DOM，再显示思考占位并等 chatllm 返回。
    appendMessage({
      role: "user",
      content: text,
      html: undefined,
      files,
      messageId: `local-user-${Date.now()}`,
    });

    const loadingId = `local-loading-${Date.now()}`;
    appendMessage({
      role: "assistant",
      content: "正在思考…",
      messageId: loadingId,
      pending: true,
    });

    try {
      const reply = await sendMessage(uid, sendText, {
        files,
        // 对话不存在时按指定 uid（如资料文件 fuid）新建可见对话，供文件↔对话一对一。
        showStatus: 1,
        title: text.slice(0, 30) || files[0]?.name || "新对话",
        displayPrompt: device ? text : undefined,
      });
      removeMessage(loadingId);
      if (device) {
        await runDeviceExecutionLoop(uid, device.uuid || "", reply);
      } else {
        appendMessage({
          role: "assistant",
          content: reply.content,
          html: reply.content_html || undefined,
          flow: reply.flow,
          messageId: `local-assistant-${Date.now()}`,
        });
      }
      clearAttachments(files);
      void reload_slidebar();
    } catch (err) {
      removeMessage(loadingId);
      throw err;
    }
  };

  const sendWithErrorHandling = async (text: string) => {
    try {
      await handleSend(text);
    } catch (err) {
      console.error("[chat_form] 发送失败，详细错误:", err);
      const errorMsg = describeSendError(err);
      if (!currentUid) {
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
  };

  inputController = initChatInput(footer, {
    canSend: () => attachments.length > 0,
    onSend: async (text) => {
      await sendWithErrorHandling(text);
    },
  });

  // 页内切换会话时同步输入区上下文，清理上一对话的输入/附件与错误提示。
  // deno-lint-ignore no-explicit-any
  const g = globalThis as any;
  if (g.__chatFormSessionChangeHandler) {
    globalThis.removeEventListener("chat-session-change", g.__chatFormSessionChangeHandler);
  }
  const onSessionChange = (event: Event) => {
    const detail = (event as CustomEvent<{ uid?: string }>).detail ?? {};
    currentUid = (detail.uid ?? "").trim();
    readLocationContext();
    deviceRecordPromise = null;
    clearInlineError();
    if (attachments.length > 0) {
      attachments.splice(0, attachments.length);
      renderAttachments();
    }
    const input = footer.querySelector<HTMLTextAreaElement>("[data-chat-input]");
    if (input && input.value) {
      input.value = "";
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
    inputController?.refresh();
  };
  g.__chatFormSessionChangeHandler = onSessionChange;
  globalThis.addEventListener("chat-session-change", onSessionChange);

  // 欢迎区「可用组件」点击：快速创建对应方向的对话（直接发送提示词）。
  if (g.__chatQuickSendHandler) {
    globalThis.removeEventListener("chat-quick-send", g.__chatQuickSendHandler);
  }
  const onQuickSend = (event: Event) => {
    const detail = (event as CustomEvent<{ text?: string }>).detail ?? {};
    const text = String(detail.text ?? "").trim();
    if (!text) return;
    void sendWithErrorHandling(text).catch(() => {});
  };
  g.__chatQuickSendHandler = onQuickSend;
  globalThis.addEventListener("chat-quick-send", onQuickSend);

  // workspace 点击文件跳转过来：没有对话时新建对话，已有对话时续聊，并自动发送消息（只执行一次）
  const params = new URLSearchParams(globalThis.location.search);
  const autoSendText = params.get("autoSend");
  if (autoSendText && autoSendText.trim()) {
    const prompt = autoSendText.trim();
    params.delete("autoSend");
    const query = params.toString();
    const nextUrl = `${globalThis.location.pathname}${query ? `?${query}` : ""}${globalThis.location.hash}`;
    globalThis.history.replaceState(globalThis.history.state, "", nextUrl);
    void sendWithErrorHandling(prompt).catch(() => {});
  }
};
