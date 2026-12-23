// tests/input_watch.test.ts
// 验证输入区发送状态：发送后立即清空输入并开始执行，执行期间可继续输入但不可发送。
import { initChatInput } from "../src/utils/input_watch.ts";

class FakeElement {
  listeners: Record<string, Array<(event: unknown) => void>> = {};
  dataset: Record<string, string> = {};
  style: Record<string, string> = {};
  attrs: Record<string, string> = {};
  value = "";
  disabled = false;
  scrollHeight = 40;
  focused = false;

  addEventListener(type: string, handler: (event: unknown) => void) {
    (this.listeners[type] ??= []).push(handler);
  }

  dispatch(type: string, event: Record<string, unknown> = {}) {
    const payload = {
      type,
      preventDefault() {},
      ...event,
    };
    for (const handler of this.listeners[type] ?? []) handler(payload);
  }

  setAttribute(key: string, value: string) {
    this.attrs[key] = value;
  }

  removeAttribute(key: string) {
    delete this.attrs[key];
  }

  focus() {
    this.focused = true;
  }
}

const createHarness = () => {
  const root = new FakeElement();
  const sendBtn = new FakeElement();
  const input = new FakeElement();
  const container = {
    querySelector(selector: string) {
      if (selector === ".tpl-chat-composer") return root;
      if (selector === '[data-chat-action="send"]') return sendBtn;
      if (selector === "[data-chat-input]") return input;
      return null;
    },
  };
  return { container, root, sendBtn, input };
};

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

Deno.test("发送后立即清空输入并进入执行状态，执行期间可输入但不能发送", async () => {
  const { container, root, sendBtn, input } = createHarness();
  const sent: string[] = [];
  const sentCount = () => sent.length;
  let release: () => void = () => {};

  initChatInput(container as unknown as HTMLElement, {
    onSend: async (text: string) => {
      sent.push(text);
      await new Promise<void>((resolve) => {
        release = resolve;
      });
    },
  });

  // 初始：有内容后可发送。
  input.value = "第一条";
  input.dispatch("input");
  if (sendBtn.disabled) throw new Error("有内容时发送按钮应可用");

  // 点击发送：立即清空输入并进入执行状态。
  sendBtn.dispatch("click");
  await flush();
  if (sentCount() !== 1 || sent[0] !== "第一条") throw new Error("应开始执行第一条");
  if (input.value !== "") throw new Error("发送后输入框应立即清空");
  if (!sendBtn.disabled) throw new Error("执行期间发送按钮应禁用");
  if (sendBtn.attrs["data-state"] !== "sending") throw new Error("应标记 sending 状态");
  if (root.dataset.sending !== "1") throw new Error("输入区应标记 sending");

  // 执行期间可以继续输入，但按钮仍禁用，点击 / Enter 都不会再次发送。
  input.value = "第二条";
  input.dispatch("input");
  if (!sendBtn.disabled) throw new Error("执行期间有内容也不能发送");
  sendBtn.dispatch("click");
  input.dispatch("keydown", { key: "Enter", shiftKey: false, isComposing: false });
  await flush();
  if (sentCount() !== 1) throw new Error("执行期间不应重复发送");

  // 任务完成后恢复发送能力，且保留新输入内容。
  release();
  await flush();
  if (input.value !== "第二条") throw new Error("完成后应保留执行期间输入的内容");
  if (sendBtn.disabled) throw new Error("完成后发送按钮应恢复可用");
  if (sendBtn.attrs["data-state"]) throw new Error("完成后应清理 sending 状态");

  sendBtn.dispatch("click");
  await flush();
  if (sentCount() !== 2 || sent[1] !== "第二条") throw new Error("完成后应能发送第二条");
});

Deno.test("Shift+Enter 不触发发送，执行失败后恢复发送能力", async () => {
  const { container, sendBtn, input } = createHarness();
  const sent: string[] = [];
  const sentCount = () => sent.length;

  initChatInput(container as unknown as HTMLElement, {
    onSend: async (text: string) => {
      sent.push(text);
      throw new Error("mock failure");
    },
  });

  input.value = "失败用例";
  input.dispatch("input");
  input.dispatch("keydown", { key: "Enter", shiftKey: true, isComposing: false });
  await flush();
  if (sentCount() !== 0) throw new Error("Shift+Enter 不应发送");

  input.dispatch("keydown", { key: "Enter", shiftKey: false, isComposing: false });
  await flush();
  if (sentCount() !== 1) throw new Error("Enter 应触发发送");
  if (input.value !== "") throw new Error("发送后应清空输入");
  if (!sendBtn.disabled) throw new Error("空输入时按钮应禁用");
  if (sendBtn.attrs["data-state"]) throw new Error("失败后应清理 sending 状态");
});
