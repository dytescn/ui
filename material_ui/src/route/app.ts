// src/route/app.ts
import { app_tpl } from "../templates.ts";
import { registerTemplates } from "../templates.ts";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

export const app_init = () => {
  const app_node = document.getElementById("app") as HTMLElement;
  if (app_node) {
    registerTemplates(TplToHtml);
    app_node.innerHTML = TplToHtml.renderString(app_tpl, {
      title: "素材管理",
      search: { id: "search_manage", placeholder: "搜索素材" },
    });
  }
};
