// src/templates.ts
// 注册 @funxdata/template 中本页面用到的结构组件，供 include() 使用。
import type { Tpl } from "@funxdata/pages/tplstype";
import {
  tpl_action,
  tpl_dropdown,
  tpl_media_card,
  tpl_page_header,
} from "@funxdata/template/uicomps";

export const templates: Record<string, string> = {
  tpl_action,
  tpl_dropdown,
  tpl_media_card,
  tpl_page_header,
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
    <span id="catalog-meta" class="font-size-12 text-muted-foreground"></span>
    <div class="row align-center w-auto gap-12" id="tags-list"></div>
  </div>

  <div class="tpl-page-body">
    <section class="tpl-page-section">
      <div id="all-cards-content" class="tpl-grid overflow-y set-scrollbar"></div>
    </section>
  </div>
</div>
`;

// ---- 由 src/view/card.ts 迁入：展示 本地状态 / 远端版本 对照 ----
export const card_tpl = `
<% it.lists.forEach(function(row){ %>
  <div class="tpl-card" data-id="<%= row.uuid %>" data-uuid="<%= row.uuid %>">
    <div class="tpl-card-tools">
      <div class="vg-dropdowns">
        <button class="vg-btn btn-icons btn-size-sm" type="button" data-action="menu" title="更多">
          <i class="vg-icon icon-dots"></i>
        </button>
        <ul class="vg-dropdowns-content hide">
          <li class="vg-dropdowns-li" data-action="settings">设置</li>
          <% if (row.installed) { %>
            <li class="vg-dropdowns-li color-error" data-action="uninstall">移除</li>
          <% } else { %>
            <li class="vg-dropdowns-li" data-action="install">安装</li>
          <% } %>
          <% if (row.has_update) { %>
            <li class="vg-dropdowns-li" data-action="install">更新到 v<%= row.remote_version %></li>
          <% } %>
        </ul>
      </div>
    </div>

    <div class="tpl-card-cover">
      <% if (row.cover) { %>
        <img src="<%= row.cover %>" alt="<%= row.name %>">
      <% } else { %>
        <i class="vg-icon icon-folder-off tpl-card-placeholder"></i>
      <% } %>
    </div>

    <div class="tpl-card-body">
      <div class="tpl-card-main">
        <p class="tpl-card-name" title="<%= row.name %>"><%= row.name %></p>
        <p class="tpl-card-meta"><%= row.type_label %> · <%= row.status_text %></p>
        <% if (row.updated_at_text) { %>
          <p class="tpl-card-meta">更新于 <%= row.updated_at_text %></p>
        <% } %>
      </div>
    </div>
  </div>
<% }) %>
`;

// ---- 由 src/view/tags.ts 迁入 ----
export const tags_tpl = `<%~ include("tpl_dropdown", it) %>`;
