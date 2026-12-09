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
      <div id="all-cards-content" class="tpl-grid project-material-contents overflow-y set-scrollbar"></div>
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
    actions: [
      { key: 'rename', title: '重命名' },
      { key: 'delete', title: '删除', variant: 'error' }
    ]
  }) %>
<% }) %>
`;

// ---- 由 src/view/dialog.ts 迁入 ----
// src/view/dialog.ts
export const dialog_delete_tpl = `<section class="vg-dialog-box">
    <div class="vg-dialog" id="dialog">
        <div class="vg-dialog-header">删除确认</div>
        <div class="vg-dialog-body">
            <p class="font-size-13 color-gray-700 line-height-lg">确定删除素材吗？删除后将无法恢复。</p>
        </div>
        <div class="vg-dialog-footer">
            <button class="vg-btn btn-type-error" id="define"> 确认 </button>
            <button class="vg-btn" id="cancel"> 取消</button>
        </div>
    </div>
</section>`;

export const dialog_input_tpl = `
<section class="vg-dialog-box">
    <div class="vg-dialog" id="dialog">
        <div class="vg-dialog-header"><%=it.info.title%></div>
        <div class="vg-dialog-body">
            <div class="vg-input" id="dialog-input">
                <input type="text" placeholder="<%=it.info.placeholder%>">
                <p class="error-tip"></p>
            </div>
        </div>
        <div class="vg-dialog-footer">
            <button class="vg-btn btn-type-brand" id="define"> 确定 </button>
            <button class="vg-btn" id="cancel"> 取消</button>
        </div>
    </div>
</section>`;

// ---- 由 src/view/tags.ts 迁入 ----
// src/view/tags.ts
export const tags_tpl = `
<div class="vg-dropdowns-modules dropdowns-width-lg" fxtag="type">
    <div class="vg-dropdowns-title">
        <button class="vg-btn btn-block">
        <p class="mr-4 flex1 text-overflow" fxtag="select_name">全部类型</p>
        <i class="vg-icon icon-down"></i>
        </button>
    </div>
    <ul class="vg-dropdowns-content position-br hide">
    </ul>
</div>
`;
