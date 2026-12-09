// src/templates.ts
// 注册 @funxdata/template 中本页面用到的结构组件，供 include() 使用。
import type { Tpl } from "@funxdata/pages/tplstype";
import {
  tpl_action,
  tpl_media_card,
  tpl_page_empty,
  tpl_page_header,
  tpl_search,
} from "@funxdata/template/uicomps";

export const templates: Record<string, string> = {
  tpl_action,
  tpl_media_card,
  tpl_page_empty,
  tpl_page_header,
  tpl_search,
};

/** 同时写入同步与异步缓存，sync / async 渲染都能 include。 */
export const registerTemplates = (tpl: Tpl): void => {
  const compile = tpl.compile;
  if (!compile) throw new Error("Tpl.compile is not available");

  for (const [name, source] of Object.entries(templates)) {
    const compiled = compile.call(tpl, source);
    tpl.loadTemplate(name, compiled);
    tpl.loadTemplate(name, compiled, { async: true });
  }
};

// ---- 由 src/view/app.ts 迁入 ----
export const app_tpl = `
<div class="tpl-page" data-page="plugins">
  <%~ include("tpl_page_header", it) %>

  <div class="tpl-page-toolbar">
    <div class="flex1"></div>
    <div class="row align-center w-auto gap-12" id="tags-list"></div>
  </div>

  <div class="tpl-page-body">
    <section class="tpl-page-section">
      <div id="all-cards-content" class="tpl-grid project-material-contents overflow-y set-scrollbar"></div>
    </section>
  </div>
</div>
`;

// ---- 由 src/view/card.ts 迁入 ----
export const card_tpl = `
<% it.lists.forEach(function(row){ %>
  <%~ include("tpl_media_card", {
    id: row.uuid,
    uuid: row.uuid,
    name: row.name,
    type_icon: row.icon,
    actions: [
      { key: 'settings', title: '设置' },
      row.installed
        ? { key: 'uninstall', title: '移除', variant: 'error' }
        : { key: 'install', title: '安装' }
    ]
  }) %>
<% }) %>
`;

// ---- 由 src/view/tags.ts 迁入 ----
export const tags_tpl =`
    <div class="vg-dropdowns-modules dropdowns-width-lg" fxtag="type">
        <div class="vg-dropdowns-title">
            <button class="vg-btn btn-block">
            <p class="mr-4 flex1 text-overflow" fxtag="select_name">全部类型</p>
            <i class="vg-icon icon-down"></i>
            </button>
        </div>
        <ul class="vg-dropdowns-content position-br hide" fxtag="select_content"></ul>
    </div>
`
