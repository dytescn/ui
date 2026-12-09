import { app_tpl } from "../templates.ts";
import { registerTemplates } from "../templates.ts";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

export const app_init = () => {
  const app_node = document.getElementById("app") as HTMLElement;
  if (!app_node) {
    return;
  }
  registerTemplates(TplToHtml);
  app_node.innerHTML = TplToHtml.renderString(app_tpl, {
    title: "设计工具",
  });
};
