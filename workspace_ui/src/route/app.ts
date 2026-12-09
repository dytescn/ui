import { project_tpl } from "../templates.ts";
import { create_project } from "./create.ts";
import { registerTemplates } from "../templates.ts";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

export const app_init = () => {
  const app_node = document.getElementById("app") as HTMLElement;
  if (!app_node) return;
  registerTemplates(TplToHtml);
  app_node.innerHTML = TplToHtml.renderString(project_tpl, {
    title: "所有项目",
    search: { id: "search_manage", placeholder: "搜索项目" },
    addCard: { key: "add_project", title: "创建项目", icon: "icon-plus" },
  });

  const createBtn = app_node.querySelector(
    '[data-action="add_project"]',
  ) as HTMLElement;
  if (createBtn) {
    // 移除旧监听器
    // deno-lint-ignore no-explicit-any
    const oldHandler = (createBtn as any).__clickHandler;
    if (oldHandler) createBtn.removeEventListener("click", oldHandler);
    const handler = () => create_project();
    // deno-lint-ignore no-explicit-any
    (createBtn as any).__clickHandler = handler;
    createBtn.addEventListener("click", handler);
  }
};
