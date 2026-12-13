// src/templates.ts
// 注册 @funxdata/template 中本页面用到的结构组件，供 include() 使用。
import type { Tpl } from "@funxdata/pages/tplstype";
import {
  tpl_action,
  tpl_dialog_confirm,
  tpl_dialog_form,
  tpl_dropdown,
  tpl_media_card,
  tpl_page_header,
  tpl_search,
} from "@funxdata/template/uicomps";

export const templates: Record<string, string> = {
  tpl_action,
  tpl_dialog_confirm,
  tpl_dialog_form,
  tpl_dropdown,
  tpl_media_card,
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
// src/view/app.ts
export const app_tpl = `
<div class="tpl-page" data-page="material">
  <%~ include("tpl_page_header", it) %>

  <div class="tpl-page-toolbar">
    <div class="flex1 row align-center gap-12" id="tags-list"></div>
    <%~ include("tpl_search", it.search) %>
  </div>

  <div class="tpl-page-body">
    <section class="tpl-page-section">
      <div id="all-cards-content" class="tpl-grid overflow-y set-scrollbar"></div>
    </section>
  </div>
</div>
`;

// ---- 由 src/view/card.ts 迁入 ----
// src/view/card.ts
export const card_tpl = `
<% it.lists.forEach(function(row){ %>
  <%~ include("tpl_media_card", {
    id: row.id,
    uuid: row.uuid,
    name: row.name,
    cover: row.cover || '/assets/imgs/default-cover.png',
    type_icon: row.type_icon,
    updated_at: row.updated_at,
    actionsLayout: 'inline',
    actions: [
      { key: 'rename', title: '重命名' },
      { key: 'delete', title: '删除', variant: 'error' }
    ]
  }) %>
<% }) %>
`;

// ---- 由 src/view/dialog.ts 迁入 ----
// src/view/dialog.ts
// ---- 由 src/view/tags.ts 迁入 ----
// src/view/tags.ts
export const tags_tpl = `<%~ include("tpl_dropdown", it) %>`;
