import { registerTemplates } from "../templates.ts";
import { chattpl as app_tpl } from "@funxdata/template/uitpl";
import { buildWelcomeHtml } from "./chat_components.ts";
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
      welcome: uuid ? { html: "" } : { html: buildWelcomeHtml() },
      threadList: { tpl: "tpl_chat_sidebar_shell" },
      header: { tpl: "tpl_chat_header_shell" },
      message: { tpl: "tpl_chat_message_dispatch" },
      composer: { tpl: "tpl_chat_composer_shell" },
    },
  });
};
