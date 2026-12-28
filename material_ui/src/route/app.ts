// src/route/app.ts
import { registerTemplates } from "../templates.ts";
import { material_tpl } from "@funxdata/template/uitpl";
import { tpl_search } from "@funxdata/template/uicomps";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

export const app_init = () => {
  const app_node = document.getElementById("app") as HTMLElement;
  if (app_node) {
    registerTemplates(TplToHtml);
    const searchHtml = TplToHtml.renderString(tpl_search, {
      id: "search_manage",
      placeholder: "搜索素材",
    });
    app_node.innerHTML = TplToHtml.renderString(material_tpl, {
      title: "素材管理",
      search: { id: "search_manage", placeholder: "搜索素材" },
      slots: {
        toolbarLeft: {
          html: '<div class="flex1 row align-center gap-12" id="tags-list"></div>',
        },
        toolbarRight: { html: searchHtml },
        body: {
          html: `
  <section class="tpl-page-section">
    <div id="material-cards-content" class="tpl-grid"></div>
    <div id="material-empty-content" hidden></div>
    <div id="material-load-more" class="material-load-more"></div>
  </section>
  <div id="material-drawer-root"></div>`,
        },
      },
    });
  }
};
