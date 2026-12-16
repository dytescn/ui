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

/** 素材编辑抽屉：基于原生 dialog 的 vg-drawers 结构（与 funxdata/template 抽屉模板一致）。 */
export const material_drawer_tpl = `
<dialog class="vg-drawers vg-drawers--end" id="material-edit-drawer"
        aria-labelledby="material-edit-drawer-title"
        data-drawer-backdrop="true" data-drawer-keyboard="true" data-drawer-scroll="false">
  <div class="vg-drawers-header">
    <h5 class="vg-drawers-title" id="material-edit-drawer-title"><%= it.title || '编辑素材' %></h5>
    <button class="vg-btn btn-icons btn-size-sm" type="button" data-drawer-close aria-label="关闭">
      <i class="vg-icon icon-close" aria-hidden="true"></i>
    </button>
  </div>
  <div class="vg-drawers-body"><%~ it.body %></div>
  <div class="vg-drawers-footer"><%~ it.footer %></div>
</dialog>
`;

// ---- 由 src/view/app.ts 迁入 ----
// src/view/app.ts
export const app_tpl = `
<div class="tpl-page material-page" data-page="material">
  <style>
    .material-card .material-card-tools{position:absolute;left:.375rem;right:.375rem;top:.375rem;z-index:2;display:flex;justify-content:space-between;pointer-events:none;opacity:0;transition:opacity .15s}
    .material-card:hover .material-card-tools,.material-card:focus-within .material-card-tools{opacity:1;pointer-events:auto}
    .material-card-tools .vg-btn{display:inline-flex;align-items:center;justify-content:center;width:1.625rem;height:1.625rem;padding:0;border-radius:9999px;background:rgba(255,255,255,.92);border:1px solid var(--border-color-100,#e5e7eb);box-shadow:0 2px 6px rgba(0,0,0,.12);color:var(--color-gray-700,#374151)}
    .material-card-tools .material-card-delete:hover{color:#dc2626;border-color:#fca5a5}
    .material-card-tools .material-card-edit:hover{color:var(--theme-brand,#00bd81);border-color:var(--theme-brand,#00bd81)}
    .material-load-more{display:flex;align-items:center;justify-content:center;gap:.5rem;padding:.875rem 0 .25rem;color:var(--color-gray-500,#6b7280);font-size:.8125rem}
    .material-load-more-btn{display:inline-flex;align-items:center;gap:.25rem}
    .material-edit-form{display:flex;flex-direction:column;gap:1rem}
    .material-edit-field{display:flex;flex-direction:column;gap:.375rem}
    .material-edit-label{font-size:.8125rem;font-weight:500;color:var(--color-gray-700,#374151)}
    .material-edit-field .vg-input,.material-edit-field .vg-textarea{width:100%}
    .material-edit-field textarea{min-height:7rem;resize:vertical}
    .material-edit-error{min-height:1rem;margin:0;color:#dc2626;font-size:.75rem}
  </style>
  <%~ include("tpl_page_header", it) %>

  <div class="tpl-page-toolbar">
    <div class="flex1 row align-center gap-12" id="tags-list"></div>
    <%~ include("tpl_search", it.search) %>
  </div>

  <div class="tpl-page-body">
    <section class="tpl-page-section">
      <div id="material-cards-content" class="tpl-grid"></div>
      <div id="material-load-more" class="material-load-more"></div>
    </section>
  </div>
  <div id="material-drawer-root"></div>
</div>
`;

// ---- 由 src/view/card.ts 迁入 ----
// src/view/card.ts
export const card_tpl = `
<% it.lists.forEach(function(row){ %>
  <div class="tpl-card material-card" data-id="<%= row.id %>" data-uuid="<%= row.uuid %>">
    <div class="material-card-tools">
      <button class="vg-btn btn-icons btn-size-sm material-card-delete" type="button"
              data-action="delete" title="删除素材" aria-label="删除素材">
        <i class="vg-icon icon-close" aria-hidden="true"></i>
      </button>
      <button class="vg-btn btn-icons btn-size-sm material-card-edit" type="button"
              data-action="edit" title="编辑素材信息" aria-label="编辑素材信息">
        <i class="vg-icon icon-tip" aria-hidden="true"></i>
      </button>
    </div>
    <div class="tpl-card-cover"<% if (row.cover_url) { %> style="background-image:url('<%= row.cover_url %>')"<% } %>>
      <% if (row.cover_url) { %>
        <img src="<%= row.cover_url %>" alt="<%= row.name %>">
      <% } else { %>
        <i class="vg-icon icon-folder-off tpl-card-placeholder"></i>
      <% } %>
    </div>
    <div class="tpl-card-body">
      <div class="tpl-card-main">
        <p class="tpl-card-name" title="<%= row.name %>"><%= row.name %></p>
        <% if (row.updated_at) { %>
          <p class="tpl-card-meta">更新于 <%= row.updated_at %></p>
        <% } %>
      </div>
      <% if (row.type_icon) { %>
        <span class="tpl-card-avatar" style="background-image:url('<%= row.type_icon %>')"></span>
      <% } %>
    </div>
  </div>
<% }) %>
`;

/** 编辑素材抽屉表单：名称 + 详细介绍。 */
export const material_edit_form_tpl = `
<div class="material-edit-form">
  <label class="material-edit-field">
    <span class="material-edit-label">名称</span>
    <div class="vg-input input-size-md">
      <input data-field="name" type="text" maxlength="120"
             placeholder="请输入素材名称" value="<%= it.name %>" autocomplete="off">
    </div>
  </label>
  <label class="material-edit-field">
    <span class="material-edit-label">详细介绍</span>
    <div class="vg-textarea">
      <textarea data-field="description" class="vg-textarea-value" rows="5" maxlength="2000"
                placeholder="请输入素材的详细介绍"><%= it.description %></textarea>
    </div>
  </label>
  <p class="material-edit-error" data-role="error"></p>
</div>
`;

// ---- 由 src/view/dialog.ts 迁入 ----
// src/view/dialog.ts
// ---- 由 src/view/tags.ts 迁入 ----
// src/view/tags.ts
export const tags_tpl = `<%~ include("tpl_dropdown", it) %>`;
