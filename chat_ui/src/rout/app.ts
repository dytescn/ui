import { app_tpl, registerTemplates } from "../templates.ts";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

export const app_init = (uuid: string) => {
  const app_node = document.getElementById("app") as HTMLElement;
  registerTemplates(TplToHtml);
  app_node.innerHTML = TplToHtml.renderString(app_tpl, {
    showThreadList: true,
    threads: [],
    messages: [],
    slots: {
      welcome: uuid
        ? { html: "" }
        : {
          tpl: "tpl_chat_welcome",
          data: {
            title: "开始新的设计",
            description: "随便问点什么，或从下面的建议开始。",
            suggestions: [
              { title: "帮我设计一个聊天页" },
              { title: "列出可用组件" },
            ],
          },
        },
      threadList: { tpl: "chat_sidebar_shell_tpl" },
      header: { tpl: "chat_header_shell_tpl" },
      message: { tpl: "chat_message_tpl" },
      composer: { tpl: "chat_composer_shell_tpl" },
    },
  });
};
