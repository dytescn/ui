import { app_tpl, registerTemplates } from "../templates.ts";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

export const app_init = (_uuid: string) => {
  const app_node = document.getElementById("app") as HTMLElement;
  registerTemplates(TplToHtml);
  app_node.innerHTML = TplToHtml.renderString(app_tpl, {
    showThreadList: true,
    threads: [],
    messages: [],
    // 空会话由 chat_form 中的欢迎语负责，这里不重复渲染 template 默认欢迎页。
    slots: {
      welcome: { html: "" },
      threadList: { tpl: "chat_sidebar_shell_tpl" },
      header: { tpl: "chat_header_shell_tpl" },
      message: { tpl: "chat_message_tpl" },
      composer: { tpl: "chat_composer_shell_tpl" },
    },
  });
};
