// rout/chat_components.ts
// 聊天页「可用组件」：新对话欢迎区列出的对话方向提示。
// 每个组件对应一个方向（打印文件、制作一张图片等），点击后填充 / 快速发送提示词创建对话。
// 后续可从数据库 / 配置扩展更多组件。

export interface ChatComponent {
  /** 组件唯一标识 */
  key: string;
  /** 组件名称（按钮文案） */
  title: string;
  /** 方向说明（按钮悬浮提示） */
  description: string;
  /** 点击后快速创建对话时发送的提示词 */
  prompt: string;
  /** 图标类名（icons 包） */
  icon: string;
}

export const CHAT_COMPONENTS: ChatComponent[] = [
  {
    key: "print",
    title: "打印文件",
    description: "选择文件并发送到打印机",
    prompt: "帮我打印一个文件",
    icon: "icon-export-file",
  },
  {
    key: "image",
    title: "制作一张图片",
    description: "按描述生成一张图片",
    prompt: "帮我制作一张图片",
    icon: "icon-image",
  },
  {
    key: "design_page",
    title: "设计一个聊天页",
    description: "规划聊天页的布局与交互",
    prompt: "帮我设计一个聊天页",
    icon: "icon-message",
  },
  {
    key: "list_components",
    title: "列出可用组件",
    description: "查看当前可用的对话组件",
    prompt: "列出可用组件",
    icon: "icon-task",
  },
];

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

/** 欢迎区数据（供模板 / 调试使用）：标题、说明与可用组件建议。 */
export const welcomeData = () => ({
  title: "开始新的设计",
  description: "随便问点什么，或点击下面的可用组件快速创建对话。",
  suggestions: CHAT_COMPONENTS.map((item) => ({
    title: item.title,
    prompt: item.prompt,
    icon: item.icon,
  })),
});

/** 新对话欢迎区 HTML：标题 + 可用组件按钮（data-chat-action="suggestion"）。 */
export const buildWelcomeHtml = (): string => {
  const buttons = CHAT_COMPONENTS.map(
    (item) =>
      `<button class="vg-btn btn-size-sm" type="button" data-chat-action="suggestion" data-chat-suggestion="${
        escapeHtml(item.prompt)
      }" title="${
        escapeHtml(item.description)
      }"><i class="vg-icon ${escapeHtml(item.icon)} mr-4" aria-hidden="true"></i>${
        escapeHtml(item.title)
      }</button>`,
  ).join("");

  return `<div class="tpl-chat-welcome flex flex-col items-center justify-center gap-2 p-4 text-center" data-chat-welcome>
  <i class="vg-icon icon-tip font-size-24" aria-hidden="true"></i>
  <p class="font-medium">开始新的设计</p>
  <p class="text-sm text-muted-foreground">随便问点什么，或点击下面的可用组件快速创建对话。</p>
  <div class="flex flex-col items-center gap-2">
    <span class="font-size-12 text-muted-foreground">可用组件</span>
    <div class="flex flex-wrap items-center justify-center gap-2" data-chat-components>${buttons}</div>
  </div>
</div>`;
};
