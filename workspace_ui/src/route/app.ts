import { registerTemplates } from "../templates.ts";
import { project_tpl } from "@funxdata/template/uitpl";
import { tpl_add_card } from "@funxdata/template/uicomps";
import { create_project } from "./create.ts";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

export const app_init = () => {
  const app_node = document.getElementById("app") as HTMLElement;
  if (!app_node) return;
  registerTemplates(TplToHtml);
  const addCardHtml = TplToHtml.renderString(tpl_add_card, {
    key: "add_project",
    title: "创建项目",
    icon: "icon-plus",
  });
  app_node.innerHTML = TplToHtml.renderString(project_tpl, {
    title: "所有项目",
    search: { id: "search_manage", placeholder: "搜索项目" },
    addCard: { key: "add_project", title: "创建项目", icon: "icon-plus" },
    slots: {
      toolbarRight: {
        html: `<button class="vg-btn btn-size-sm" id="filter_archived">
          <p class="mr-4 flex1 text-overflow">已归档</p>
        </button>
        <div class="vg-paginations" id="member_pagination"></div>`,
      },
      grid: { html: addCardHtml, attrs: { id: "project_all" } },
    },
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
