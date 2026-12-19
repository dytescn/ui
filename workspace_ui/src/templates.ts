// src/templates.ts
// 注册 @funxdata/template 中本页面用到的结构组件，供 include() 使用。
import type { Tpl } from "@funxdata/pages/tplstype";
import {
  tpl_action,
  tpl_add_card,
  tpl_design_card,
  tpl_dialog_alert,
  tpl_dialog_confirm,
  tpl_dialog_form,
  tpl_page_empty,
  tpl_page_header,
  tpl_project_card,
  tpl_search,
  tpl_setting_item,
  tpl_setting_list,
  tpl_vg_tabs,
} from "@funxdata/template/uicomps";

/** 内置默认封面（SVG data URI），cover 为空时使用，避免请求 /assets/imgs/default-cover.png 404。 */
export const DEFAULT_COVER = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMjAiIGhlaWdodD0iMjAwIiB2aWV3Qm94PSIwIDAgMzIwIDIwMCI+CjxkZWZzPgo8bGluZWFyR3JhZGllbnQgaWQ9ImciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj4KPHN0b3Agb2Zmc2V0PSIwIiBzdG9wLWNvbG9yPSIjZWVmMmZmIi8+PHN0b3Agb2Zmc2V0PSIwLjU1IiBzdG9wLWNvbG9yPSIjZGJlYWZlIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjZTBmMmZlIi8+CjwvbGluZWFyR3JhZGllbnQ+CjwvZGVmcz4KPHJlY3Qgd2lkdGg9IjMyMCIgaGVpZ2h0PSIyMDAiIGZpbGw9InVybCgjZykiLz4KPGNpcmNsZSBjeD0iMjU2IiBjeT0iNDYiIHI9IjM0IiBmaWxsPSIjYmZkYmZlIiBvcGFjaXR5PSIwLjY1Ii8+CjxjaXJjbGUgY3g9IjQ4IiBjeT0iMTY0IiByPSI0NiIgZmlsbD0iI2M3ZDJmZSIgb3BhY2l0eT0iMC41NSIvPgo8ZyBmaWxsPSJub25lIiBzdHJva2U9IiM2NDc0OGIiIHN0cm9rZS13aWR0aD0iNCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBvcGFjaXR5PSIwLjc1Ij4KPHBhdGggZD0iTTExMiA3MmgzNGwxMiAxNGg1MGE4IDggMCAwIDEgOCA4djQwYTggOCAwIDAgMS04IDhoLTk2YTggOCAwIDAgMS04LThWODBhOCA4IDAgMCAxIDgtOHoiLz4KPC9nPgo8ZyBmaWxsPSIjNjQ3NDhiIiBvcGFjaXR5PSIwLjU1Ij4KPHJlY3QgeD0iMTI4IiB5PSIxMDYiIHdpZHRoPSI2NCIgaGVpZ2h0PSI2IiByeD0iMyIvPgo8cmVjdCB4PSIxMjgiIHk9IjEyMCIgd2lkdGg9IjQyIiBoZWlnaHQ9IjYiIHJ4PSIzIi8+CjwvZz4KPC9zdmc+";

export const templates: Record<string, string> = {
  tpl_action,
  tpl_add_card,
  tpl_design_card,
  tpl_dialog_alert,
  tpl_dialog_confirm,
  tpl_dialog_form,
  tpl_page_empty,
  tpl_page_header,
  tpl_project_card,
  tpl_search,
  tpl_setting_item,
  tpl_setting_list,
  tpl_vg_tabs,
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
export const project_tpl = `
<div class="tpl-page" data-page="project">
  <%~ include("tpl_page_header", it) %>

  <div class="tpl-page-toolbar">
    <%~ include("tpl_search", it.search) %>
    <div class="tpl-toolbar-right">
      <button class="vg-btn btn-size-sm" id="filter_archived">
        <p class="mr-4 flex1 text-overflow">已归档</p>
      </button>
      <div class="vg-paginations" id="member_pagination"></div>
    </div>
  </div>

  <div class="tpl-page-body">
    <section class="tpl-page-section">
      <div class="tpl-grid" id="project_all">
        <%~ include("tpl_add_card", it.addCard) %>
      </div>
    </section>
  </div>
</div>
`;

export const workspace_tpl = `
<div class="tpl-page" data-page="workspace">
  <style>
    .workspace-design-card{cursor:pointer;}
    .workspace-design-card .tpl-card-fileicon{position:absolute;left:.5rem;top:.5rem;z-index:2;width:2rem;height:2rem;padding:.25rem;border-radius:.5rem;background:rgba(255,255,255,.94);box-shadow:0 2px 6px rgba(0,0,0,.14);}
    .workspace-design-card .tpl-card-fileicon svg{width:100%;height:100%;display:block;}
    .workspace-card-menu{position:absolute;right:0;top:2.1rem;min-width:7rem;padding:.25rem;background:#fff;border:1px solid #e5e7eb;border-radius:.5rem;box-shadow:0 6px 18px rgba(0,0,0,.12);z-index:3;}
    .workspace-card-menu[hidden]{display:none;}
    .workspace-card-menu button{display:block;width:100%;padding:.375rem .625rem;border:0;border-radius:.375rem;background:transparent;font-size:.8125rem;text-align:left;cursor:pointer;}
    .workspace-card-menu button:hover{background:#f3f4f6;}
    .workspace-card-menu button[data-action="deleteFile"]{color:#dc2626;}
  </style>
  <%~ include("tpl_page_header", { title: it.project.name }) %>

  <div class="tpl-page-toolbar">
    <%~ include("tpl_vg_tabs", { items: [
      { title: '文件', href: '/workspace?puid=' + it.project.uuid, active: it.active === 'list' },
      { title: '设置', href: '/workspace/setting?puid=' + it.project.uuid, active: it.active === 'setting' }
    ] }) %>

    <div class="tpl-toolbar-right">
      <%~ include("tpl_action", { key: "screen_file_add", icon: "icon-digitalscreen", title: "添加大屏文件", size: "md" }) %>
      <%~ include("tpl_action", { key: "design_file_add", icon: "icon-plus", title: "添加文件", size: "md" }) %>
    </div>
  </div>

  <div class="tpl-page-body">
    <section class="tpl-page-section" id="project_content">
      <div id="design-files" class="tpl-grid overflow-y set-scrollbar"></div>
    </section>
  </div>
  <div id="workspace_versions_root"></div>
</div>
`;

// ---- 由 src/view/card.ts 迁入 ----
export const workspace_design_card_tpl = `
<% it.designfiles.forEach(function(rowitem){ %>
  <% var cover = rowitem.cover ? ('/assets/' + rowitem.cover) : '${DEFAULT_COVER}'; %>
  <div class="tpl-card workspace-design-card" data-uuid="<%= rowitem.uuid %>" data-name="<%= rowitem.name %>" data-type-name="<%= rowitem.design_type_name || '' %>" data-action="openFile">
    <div class="tpl-card-cover" style="background-image:url('<%= cover %>')">
      <span class="tpl-card-fileicon"><%~ rowitem.icon_svg %></span>
    </div>
    <div class="tpl-card-body">
      <div class="tpl-card-main">
        <p class="tpl-card-name" title="<%= rowitem.name %>"><%= rowitem.name %></p>
        <p class="tpl-card-meta">最新版本：<span><%= rowitem.latest_version_name || '—' %></span></p>
        <p class="tpl-card-meta">更新于：<span><%= rowitem.updated_at_display || '' %></span></p>
      </div>
    </div>
    <div class="tpl-card-tools">
      <button class="vg-btn btn-icons btn-size-sm" type="button" data-action="viewSteps" title="查看版本" aria-label="查看版本">
        <i class="vg-icon icon-history"></i>
      </button>
      <button class="vg-btn btn-icons btn-size-sm" type="button" data-action="cardMenu" title="更多操作" aria-label="更多操作" aria-expanded="false">
        <i class="vg-icon icon-dots"></i>
      </button>
      <div class="workspace-card-menu" data-role="card-menu" hidden>
        <button type="button" data-action="deleteFile">删除文件</button>
      </div>
    </div>
  </div>
<% }) %>
`;

/** 版本抽屉：右侧原生 dialog 抽屉展示项目或单个设计文件的版本更新历史。 */
export const workspace_versions_drawer_tpl = `
<dialog class="vg-drawers vg-drawers--end" data-workspace-drawer="versions"
        id="workspace-versions-drawer" aria-labelledby="workspace-versions-title"
        data-drawer-backdrop="true" data-drawer-keyboard="true" data-drawer-scroll="false">
    <div class="vg-drawers-header">
      <h5 class="vg-drawers-title" id="workspace-versions-title">版本更新</h5>
      <button class="vg-btn btn-icons btn-size-sm" type="button" data-drawer-close aria-label="关闭">
        <i class="vg-icon icon-close" aria-hidden="true"></i>
      </button>
    </div>
    <div class="vg-drawers-body" id="workspace_versions_body"></div>
    <div class="vg-drawers-footer">
      <button class="vg-btn btn-size-sm" type="button" data-versions-action="refresh">刷新</button>
      <button class="vg-btn btn-size-sm" type="button" data-drawer-close>关闭</button>
    </div>
</dialog>
`;

export const workspace_version_list_tpl = `
<% if (!it.versions || it.versions.length === 0) { %>
  <div class="tpl-page-empty" style="padding:24px 0;text-align:center;color:#64748b;">
    <p style="margin:0 0 4px;font-size:14px;">暂无版本更新记录</p>
    <p style="margin:0;font-size:12px;">保存设计文件后会自动生成版本</p>
  </div>
<% } else { %>
  <% it.versions.forEach(function(v){ %>
    <div class="vg-drawers-module">
      <div style="display:flex;align-items:center;gap:10px;">
        <% if (v.cover) { %>
          <img src="/assets/<%= v.cover %>" alt="" style="width:56px;height:36px;object-fit:cover;border-radius:6px;flex:0 0 auto;">
        <% } %>
        <div style="min-width:0;flex:1;">
          <p class="vg-drawers-module-title" style="margin:0;"><%= v.design_name || '设计文件' %> · <%= v.name || '版本' %></p>
          <p style="margin:2px 0 0;font-size:12px;color:#64748b;">更新时间：<%= v.created_at || '' %></p>
        </div>
      </div>
      <% if (v.logs) { %><p style="margin:0;font-size:12px;color:#475569;"><%= v.logs %></p><% } %>
      <% if (v.fuid) { %><p style="margin:0;font-size:12px;color:#94a3b8;word-break:break-all;">ostfil：<%= v.fuid %></p><% } %>
      <% if (v.version_object) { %><p style="margin:0;font-size:12px;color:#94a3b8;word-break:break-all;">designdb：<%= v.version_object.db_name %> / <%= v.version_object.collection %> / <%= v.version_object.object_uid %></p><% } %>
    </div>
  <% }) %>
<% } %>
`;

/** 添加大屏文件：右侧抽屉列出 .screen 工作目录，可将未注册的工作目录登记为设计文件。 */
export const workspace_screen_picker_tpl = `
<dialog class="vg-drawers vg-drawers--end" data-workspace-drawer="screen-picker"
        id="workspace-screen-picker" aria-labelledby="workspace-screen-picker-title"
        data-drawer-backdrop="true" data-drawer-keyboard="true" data-drawer-scroll="false">
    <div class="vg-drawers-header">
      <h5 class="vg-drawers-title" id="workspace-screen-picker-title">添加大屏文件</h5>
      <button class="vg-btn btn-icons btn-size-sm" type="button" data-drawer-close aria-label="关闭">
        <i class="vg-icon icon-close" aria-hidden="true"></i>
      </button>
    </div>
    <div class="vg-drawers-body" id="workspace_screen_picker_body"></div>
    <div class="vg-drawers-footer">
      <button class="vg-btn btn-size-sm" type="button" data-screen-picker-action="refresh">刷新</button>
      <button class="vg-btn btn-size-sm" type="button" data-drawer-close>关闭</button>
    </div>
</dialog>
`;

export const workspace_screen_picker_list_tpl = `
<% if (!it.screens || it.screens.length === 0) { %>
  <div class="tpl-page-empty" style="padding:24px 0;text-align:center;color:#64748b;">
    <p style="margin:0 0 4px;font-size:14px;">未找到大屏工作目录</p>
    <p style="margin:0;font-size:12px;">请先在 screen 中创建 .screen 工作目录</p>
  </div>
<% } else { %>
  <% it.screens.forEach(function(s){ %>
    <div class="vg-drawers-module">
      <div style="display:flex;align-items:center;gap:10px;">
        <div style="min-width:0;flex:1;">
          <p class="vg-drawers-module-title" style="margin:0;"><%= s.design_name || s.file_name || s.project || s.stem %></p>
          <p style="margin:2px 0 0;font-size:12px;color:#64748b;">工作目录：<%= s.name %><% if (s.project) { %> · 项目：<%= s.project %><% } %><% if (s.port) { %> · 端口：<%= s.port %><% } %></p>
          <% if (s.latest_version_name) { %><p style="margin:0;font-size:12px;color:#94a3b8;">最新版本：<%= s.latest_version_name %></p><% } %>
        </div>
        <div style="flex:0 0 auto;">
          <% if (s.registered) { %>
            <span style="font-size:12px;color:#16a34a;">已添加</span>
          <% } else { %>
            <button class="vg-btn btn-size-sm" type="button" data-screen-picker-action="register" data-screen-index="<%= s.index %>">添加</button>
          <% } %>
        </div>
      </div>
    </div>
  <% }) %>
<% } %>
`;

/** 添加文件来源选择：本机文件 / 本机文件夹。 */
export const workspace_add_source_tpl = `
<div class="vg-dialog-box" data-dialog="add-source">
  <div class="vg-dialog" role="dialog" aria-modal="true">
    <div class="vg-dialog-header">添加文件</div>
    <div class="vg-dialog-body">
      <p style="margin:0;font-size:13px;color:#475569;">从本机选择文件或文件夹添加到当前项目：可编辑的设计文件会迁移进本系统；选择的目录会按规则匹配设计类型。</p>
    </div>
    <div class="vg-dialog-footer">
      <button class="vg-btn btn-type-brand" type="button" data-add-source-action="file">选择文件</button>
      <button class="vg-btn" type="button" data-add-source-action="dir">选择文件夹</button>
      <button class="vg-btn" type="button" data-add-source-action="cancel">取消</button>
    </div>
  </div>
</div>
`;

/** 目录未匹配到设计类型时，设置并保存目录匹配规则。 */
export const workspace_dir_rule_tpl = `
<div class="vg-dialog-box" data-dialog="dir-rule">
  <div class="vg-dialog" role="dialog" aria-modal="true">
    <div class="vg-dialog-header">设置目录匹配规则</div>
    <div class="vg-dialog-body">
      <p style="margin:0 0 8px;font-size:12px;color:#64748b;word-break:break-all;">目录：<%= it.path %></p>
      <p style="margin:0 0 12px;font-size:12px;color:#64748b;">未匹配到设计类型，请选择对应的设计类型并设置匹配规则（规则保存后，同类目录会自动匹配）。</p>
      <div class="vg-input-group mb-16">
        <label class="font-size-13 color-gray-700">设计类型</label>
        <select class="vg-input" data-rule-field="type">
          <% it.types.forEach(function(t){ %>
            <option value="<%= t.uuid %>" data-type-name="<%= t.type_name %>"><%= t.type_name %></option>
          <% }) %>
        </select>
      </div>
      <div class="vg-input-group mb-16">
        <label class="font-size-13 color-gray-700">匹配方式</label>
        <select class="vg-input" data-rule-field="rule_type">
          <option value="path"<%= it.ruleType === 'path' ? ' selected' : '' %>>此目录路径</option>
          <option value="suffix"<%= it.ruleType === 'suffix' ? ' selected' : '' %>>目录名后缀</option>
          <option value="has_file"<%= it.ruleType === 'has_file' ? ' selected' : '' %>>目录包含文件</option>
        </select>
      </div>
      <div class="vg-input-group mb-16">
        <label class="font-size-13 color-gray-700">规则值</label>
        <input class="vg-input" data-rule-field="pattern" value="<%= it.pattern %>" placeholder="目录路径 / .screen / screen.json" />
      </div>
    </div>
    <div class="vg-dialog-footer">
      <button class="vg-btn btn-type-brand" type="button" data-dir-rule-action="confirm">保存规则并添加</button>
      <button class="vg-btn" type="button" data-dir-rule-action="cancel">取消</button>
    </div>
  </div>
</div>
`;

// ---- 由 src/view/create.ts 迁入 ----
export const create_project_tpl = `<%~ include("tpl_dialog_form", {
  title: "新建项目",
  fields: [{ name: "name", label: "项目名称", placeholder: "请输入项目名称" }]
}) %>`;

// ---- 由 src/view/icons.ts 迁入 ----
export const icon_coreldraw = `
<svg xmlns="http://www.w3.org/2000/svg" x="0px" y="0px" width="100" height="100" viewBox="0 0 48 48">
<path fill="#00933e" d="M18.376,15.078c-0.067-0.875-0.027-1.751,0-2.626c0.072-2.274,0.312-4.526,0.917-6.727 c0.146-0.53,0.293-1.061,0.558-1.548c0.055-0.011,0.111-0.025,0.167-0.032c0.644-0.08,1.285-0.173,1.933-0.225 c0.663-0.053,1.326-0.099,1.991-0.119c0.482-0.014,0.964-0.002,1.446-0.001c0.28,0.001,0.562-0.009,0.841,0.006 c0.606,0.032,1.212,0.077,1.818,0.116c0.342,0.668,0.557,1.382,0.744,2.104c0.471,1.815,0.692,3.667,0.798,5.536 c0.067,1.193,0.091,2.387,0.058,3.58c-0.048,1.739-0.16,3.541-0.352,5.27c-0.047-0.018-2.072-1.348-3.08-1.902 c-1.141-0.628-2.309-1.2-3.495-1.734c-1.014-0.457-2.044-0.878-3.086-1.265C19.219,15.357,18.815,15.164,18.376,15.078z"></path><path fill="#2ac54b" d="M18.376,15.078c0.439,0.086,0.843,0.278,1.258,0.433c1.043,0.387,2.072,0.809,3.086,1.265 c1.186,0.534,2.354,1.107,3.495,1.734c1.007,0.554,1.994,1.141,2.948,1.782c0.04,0.027,0.106,0.073,0.135,0.087 c-0.021,0.185-0.037,0.338-0.058,0.523c-0.092,0.018-0.176,0.06-0.257,0.104c-1.218,0.656-2.371,1.41-3.447,2.278 c-0.835,0.674-1.617,1.404-2.346,2.194c-0.493,0.534-0.948,1.099-1.425,1.646c-0.535-0.664-1.068-1.33-1.636-1.966 c-0.31-0.347-0.601-0.712-0.956-1.017c-0.205-1.392-0.386-2.787-0.521-4.186c-0.111-1.15-0.202-2.302-0.245-3.458 C18.391,16.025,18.364,15.552,18.376,15.078z"></path><path fill="#00933e" d="M34.052,18.965c0.103-0.805,0.217-1.607,0.282-2.417c0.114-1.429,0.105-2.855-0.044-4.282 c-0.162-1.54-0.459-3.05-0.954-4.52c-0.381-1.133-0.878-2.211-1.505-3.229c-0.022-0.035-0.034-0.076-0.051-0.115 c0.754,0.101,1.494,0.272,2.241,0.411c0.376,0.07,0.741,0.2,1.125,0.231c0.473,0.477,0.844,1.032,1.202,1.595 c0.959,1.51,1.588,3.148,1.849,4.921c0.17,1.15,0.172,2.306,0.087,3.463c-0.074,1.004-0.224,1.998-0.42,2.985 c-0.011,0.056-0.031,0.11-0.047,0.165C36.539,18.333,35.289,18.621,34.052,18.965z"></path><path fill="#607d8b" d="M24.003,43.764c1.13,0,2.259,0.003,3.389-0.003c0.16-0.001,0.207,0.019,0.164,0.199 c-0.302,1.286-0.593,2.574-0.881,3.863C26.644,47.964,26.586,48,26.446,48c-1.633-0.005-3.267-0.005-4.9,0 c-0.129,0-0.187-0.034-0.216-0.163c-0.288-1.281-0.575-2.563-0.88-3.84c-0.055-0.23,0.024-0.236,0.207-0.235 C21.772,43.768,22.888,43.764,24.003,43.764z"></path><path fill="#00933e" d="M15.717,5.269c-0.237,0.537-0.514,1.056-0.731,1.603c-0.596,1.509-0.975,3.073-1.189,4.679 c-0.08,0.598-0.135,1.199-0.178,1.8c-0.034,0.137-0.092,0.198-0.252,0.137c-0.207-0.078-0.424-0.129-0.64-0.182 c-1.007-0.247-2.014-0.491-3.021-0.737c0.022-0.61,0.124-1.209,0.248-1.806c0.234-1.131,0.644-2.198,1.177-3.22 c0.03-0.057,0.068-0.109,0.102-0.164c0.033-0.011,0.07-0.016,0.099-0.034c0.814-0.508,1.658-0.959,2.534-1.348 C14.472,5.729,15.077,5.453,15.717,5.269z"></path><path fill="#2196f3" d="M28.047,3.922c-0.606-0.039-1.212-0.084-1.818-0.116C25.949,3.791,25.668,3.8,25.388,3.8 c-0.482-0.001-0.964-0.013-1.446,0.001c-0.664,0.02-1.328,0.065-1.991,0.119c-0.648,0.052-1.289,0.145-1.933,0.225 c-0.056,0.007-0.111,0.021-0.167,0.032c0.37-0.954,0.903-1.809,1.586-2.568c0.519-0.577,1.131-1.028,1.81-1.408 c0.547-0.336,1.08-0.201,1.595,0.046c1.104,0.608,1.943,1.476,2.604,2.533C27.676,3.146,27.88,3.525,28.047,3.922z"></path><path fill="#2ac54b" d="M9.707,12.57c1.007,0.245,2.014,0.489,3.021,0.737c0.215,0.053,0.433,0.103,0.64,0.182 c0.16,0.06,0.218,0,0.252-0.137c-0.038,0.718-0.049,1.437-0.017,2.155c0.056,1.249,0.192,2.491,0.4,3.724 c0.016,0.097,0.044,0.195,0.02,0.295c-0.469-0.316-0.937-0.634-1.407-0.948c-0.782-0.523-1.59-1.001-2.414-1.455 c-0.075-0.041-0.155-0.074-0.233-0.111C9.72,15.541,9.609,14.062,9.707,12.57z"></path><path fill="#00933e" d="M40.834,17.891c-0.467,0.028-0.935,0.055-1.402,0.083c0.303-1.508,0.535-3.028,0.538-4.569 c0.003-2.023-0.424-3.957-1.304-5.786c-0.321-0.667-0.712-1.292-1.105-1.917c0.076,0.018,0.151,0.034,0.227,0.053 c0.301,0.074,0.585,0.208,0.896,0.243c0,0,0.012,0.009,0.011,0.009c0.013,0.012,0.026,0.023,0.04,0.035 c0.505,0.575,0.908,1.22,1.283,1.882c0.635,1.12,1.093,2.307,1.321,3.579c0.173,0.965,0.152,1.933,0.058,2.902 c-0.107,1.102-0.274,2.196-0.508,3.278C40.873,17.752,40.852,17.821,40.834,17.891z"></path><path fill="#2196f3" d="M35.145,5.046c-0.384-0.032-0.748-0.161-1.125-0.231c-0.747-0.139-1.487-0.311-2.241-0.411 c-0.4-0.587-0.809-1.168-1.286-1.697C29.457,1.557,28.357,0.634,26.935,0c1.635,0.351,3.062,0.972,4.481,1.847 c1.38,0.852,2.606,1.884,3.667,3.112C35.106,4.986,35.124,5.017,35.145,5.046z"></path><path fill="#90caf9" d="M15.717,5.269c-0.64,0.184-1.245,0.46-1.851,0.729c-0.876,0.389-1.721,0.84-2.534,1.348 c-0.029,0.018-0.066,0.023-0.099,0.034c0.956-1.728,2.218-3.195,3.769-4.414c0.038-0.03,0.068-0.078,0.127-0.07 c0.476,0.329,0.951,0.657,1.427,0.986C16.277,4.345,15.997,4.807,15.717,5.269z"></path><path fill="#90caf9" d="M6.819,10.913C6.87,10.498,7.017,10.108,7.16,9.72c0.565-1.526,1.416-2.883,2.461-4.124 c0.899-1.067,1.916-2.005,3.077-2.783c0.405-0.271,0.824-0.519,1.287-0.685c-0.482,0.365-0.957,0.737-1.402,1.146 C10.839,4.88,9.534,6.779,8.75,9.025C8.729,9.086,8.709,9.147,8.688,9.208c-0.613,0.529-1.224,1.059-1.783,1.646 C6.881,10.879,6.848,10.894,6.819,10.913z"></path><path fill="#2ac54b" d="M8.24,16.121c-0.448-0.179-0.895-0.358-1.343-0.536c-0.046-0.018-0.094-0.032-0.141-0.048 c-0.096-0.398-0.113-0.806-0.152-1.21c-0.075-0.786-0.114-1.573-0.002-2.36c0.492,0.091,0.983,0.181,1.475,0.272 c-0.095,1.214-0.026,2.421,0.145,3.625C8.234,15.948,8.235,16.035,8.24,16.121z"></path><path fill="#00933e" d="M8.077,12.238c-0.492-0.091-0.983-0.181-1.475-0.272c0.054-0.355,0.073-0.717,0.217-1.053 c0.029-0.019,0.063-0.034,0.086-0.059c0.559-0.587,1.17-1.118,1.783-1.646c-0.225,0.764-0.427,1.533-0.525,2.326 C8.133,11.769,8.105,12.004,8.077,12.238z"></path><path fill="#2196f3" d="M38.663,5.937c-1.045-1.283-2.226-2.418-3.634-3.299c-0.328-0.205-0.658-0.419-1.042-0.516 c1.398,0.986,2.58,2.189,3.573,3.579c0.076,0.018,0.151,0.034,0.227,0.053c0.301,0.074,0.585,0.208,0.896,0.243 C38.677,5.976,38.676,5.952,38.663,5.937z"></path><path fill="#ff6f00" d="M27.834,36.981c0.193,0.346,0.346,0.711,0.487,1.08c-0.84,1.014-1.726,1.987-2.66,2.916 c-0.009-0.009-0.083,0.077-0.028-0.026c0.491-0.81,0.971-1.626,1.411-2.465C27.307,37.984,27.571,37.483,27.834,36.981z"></path><path fill="#2196f3" d="M20.31,0.18c-0.629,0.191-1.258,0.384-1.843,0.694c-0.06,0.022-0.122,0.039-0.179,0.065 c-0.887,0.407-1.729,0.893-2.524,1.457c-0.219,0.155-0.439,0.285-0.678,0.499c0.476,0.329,0.996,0.658,1.471,0.987 c0.396-0.5,0.773-1.016,1.224-1.47c0.257-0.259,0.516-0.517,0.774-0.775c0.074,0,0.111-0.062,0.158-0.103 c0.338-0.292,0.697-0.554,1.068-0.801c0.41-0.274,0.847-0.5,1.285-0.729C20.808,0.051,20.556,0.105,20.31,0.18z"></path><path fill="#ff6f00" d="M28.647,38.814c0.044,0.103,0.087,0.206,0.131,0.309c-0.551,0.605-1.796,1.892-1.81,1.879 C27.504,40.322,28.11,39.494,28.647,38.814z"></path><polygon fill="#9a2150" points="25.557,41.09 25.547,41.093 25.559,41.092"></polygon><path fill="#2ac54b" d="M14.053,19.571c-0.011-0.016-0.022-0.032-0.033-0.047C14.069,19.513,14.053,19.547,14.053,19.571z"></path><path fill="#2ac54b" d="M38.734,6.04c-0.013-0.012-0.026-0.024-0.04-0.035C38.708,6.017,38.721,6.029,38.734,6.04z"></path><path fill="#ff6f00" d="M26.201,33.781l0.007-0.014l-0.187-0.305c-0.483-0.847-1.038-1.653-1.542-2.514	c-1.429-2.442-3.783-5.153-4.351-5.789c-0.31-0.347-0.601-0.712-0.956-1.017c0.178,1.153,0.362,2.306,0.59,3.45	c0.123,0.617,0.389,1.847,0.389,1.847l0.871,3.765c0.007,0.035,0.013,0.07,0.021,0.105c0.008,0.031,0.017,0.061,0.024,0.092	l0.031,0.135l0.097,0.352c0.29,1.164,0.589,2.327,0.917,3.481c0.26,0.914,0.531,1.826,0.799,2.738l0.004,0.013l0,0	c0.101,0.344,0.202,0.688,0.301,1.033c0.041,0.14,0.101,0.194,0.254,0.188c0.36-0.013,0.72-0.011,1.08-0.001	c0.134,0.004,0.186-0.045,0.222-0.168c0.265-0.902,0.544-1.801,0.805-2.704c0.374-1.297,0.736-2.598,1.061-3.908	C26.501,34.298,26.347,34.042,26.201,33.781z"></path><g><path fill="#9a2150" d="M16.087,27.235c-0.856-2.507-1.565-5.054-2.034-7.664c-0.011-0.015-0.022-0.031-0.032-0.046 c-0.468-0.316-0.936-0.633-1.405-0.947c-0.782-0.523-1.59-1.001-2.414-1.455c-0.075-0.041-0.155-0.074-0.233-0.11 c0.014,0.099,0.026,0.199,0.044,0.298c0.391,2.19,1.019,4.315,1.788,6.4c0.92,2.494,2.032,4.901,3.251,7.261 c0.321,0.622,0.658,1.234,1.003,1.84c0.356-0.808,0.767-1.616,1.235-2.331C16.866,29.407,16.46,28.328,16.087,27.235z"></path><polygon fill="#9a2150" points="14.02,19.524 14.021,19.525 14.022,19.526"></polygon><path fill="#9a2150" d="M15.591,33.581c-1.656-2.533-3.19-5.135-4.443-7.895c-0.94-2.07-1.722-4.195-2.278-6.402 c-0.263-1.044-0.461-2.101-0.629-3.163c-0.448-0.179-0.895-0.358-1.343-0.536c-0.046-0.018-0.094-0.032-0.141-0.048 c0.004,0.072,0.003,0.144,0.013,0.215c0.25,1.717,0.654,3.397,1.195,5.045c1.17,3.563,2.883,6.865,4.853,10.04 c0.791,1.274,1.654,2.493,2.556,3.681c0.095-0.262,0.196-0.53,0.305-0.805C15.65,33.669,15.618,33.622,15.591,33.581z"></path><path fill="#ff6f00" d="M21.166,39.749c0.371,0.402,0.748,0.799,1.13,1.207c0.05-0.117-1.189-2.174-1.707-3.168 c-0.59-1.133-2.274-4.808-2.296-4.86c-0.35-0.81-0.681-1.627-1.004-2.447c-0.468,0.715-0.879,1.522-1.235,2.331 c0.706,1.24,1.464,2.449,2.318,3.599C19.238,37.578,20.18,38.682,21.166,39.749z"></path><path fill="#ff6f00" d="M20.105,40.054c0.317,0.318,0.653,0.617,0.945,0.891c0.005,0.049-3.708-4.718-5.371-7.233 c-0.109,0.275-0.21,0.544-0.305,0.805c1.189,1.567,2.454,3.075,3.787,4.531C19.471,39.387,19.78,39.728,20.105,40.054z"></path></g><path fill="#bed70f" d="M26.641,34.561l-4.875-7.435c0,0,4.157-5.575,7.475-6.223C29.241,20.903,28.647,27.732,26.641,34.561	z"></path><g><path fill="#bed70f" d="M32.569,25.216c-0.951,3.113-2.13,6.139-3.478,9.099c-0.407,0.894-0.837,1.777-1.257,2.666 c0.193,0.346,0.346,0.711,0.487,1.08c0.63-0.711,1.197-1.47,1.745-2.244c1.435-2.024,2.585-4.211,3.684-6.427 c0.37-0.745,0.715-1.503,1.055-2.263c0.293-0.653,0.57-1.311,0.838-1.973l-2.631-1.558C32.866,24.137,32.733,24.68,32.569,25.216z"></path><path fill="#bed70f" d="M40.834,17.891c-0.109,0.006-0.219,0.013-0.328,0.019c0.117-0.004,0.228-0.008,0.326-0.01 C40.832,17.897,40.833,17.894,40.834,17.891z"></path><path fill="#bed70f" d="M36.441,26.565c-1.783,3.677-3.964,7.11-6.393,10.389c-0.462,0.624-0.934,1.24-1.401,1.86 c0.044,0.103,0.087,0.206,0.131,0.309c0.05-0.051,0.103-0.1,0.151-0.153c0.93-1.03,1.831-2.083,2.704-3.162 c2.29-2.831,4.241-5.88,5.907-9.114c0.055-0.107,0.101-0.218,0.155-0.325l-0.914-0.541C36.668,26.074,36.559,26.321,36.441,26.565z"></path><path fill="#4caf50" d="M37.815,18.175c-1.277,0.157-2.526,0.446-3.764,0.79c-0.015,0.084-0.03,0.168-0.045,0.252 c-0.252,1.479-0.602,2.935-0.994,4.38l2.631,1.558c0.671-1.657,1.262-3.343,1.73-5.074C37.544,19.451,37.711,18.82,37.815,18.175z"></path><path fill="#4caf50" d="M40.832,17.9c-0.098,0.002-0.209,0.006-0.326,0.01c-0.358,0.021-0.716,0.042-1.074,0.063 c-0.198,0.963-0.443,1.915-0.73,2.855c-0.523,1.712-1.171,3.377-1.92,5l0.914,0.541c0.818-1.617,1.552-3.27,2.149-4.981 C40.243,20.246,40.583,19.085,40.832,17.9z"></path></g>
</svg>
`

export const icon_photoshop = `
<svg xmlns="http://www.w3.org/2000/svg" x="0px" y="0px" width="100" height="100" viewBox="0 0 48 48">
<path fill="#03A9F4" d="M6,10c0-2.209,1.791-4,4-4h28c2.209,0,4,1.791,4,4v28c0,2.209-1.791,4-4,4H10c-2.209,0-4-1.791-4-4V10z"></path><path fill="#020F16" d="M20.016,19.174h-2.002v4.434h1.973c0.547,0,0.97-0.179,1.27-0.537s0.449-0.879,0.449-1.563c0-0.71-0.153-1.274-0.459-1.694S20.53,19.181,20.016,19.174z"></path><path fill="#020F16" d="M9,9v30h30V9H9z M23.365,24.789C22.539,25.597,21.393,26,19.928,26h-1.914v5h-2.871V16.781h4.844c1.406,0,2.528,0.437,3.364,1.309s1.255,2.005,1.255,3.398S24.192,23.981,23.365,24.789z M32.682,30.336c-0.709,0.573-1.641,0.859-2.793,0.859c-0.775,0-1.459-0.151-2.051-0.454s-1.057-0.725-1.392-1.265s-0.503-1.123-0.503-1.748h2.627c0.014,0.481,0.125,0.843,0.337,1.084s0.558,0.361,1.04,0.361c0.742,0,1.113-0.335,1.113-1.006c0-0.234-0.112-0.451-0.337-0.649S30,27.052,29.225,26.713c-1.139-0.462-1.922-0.94-2.349-1.436s-0.64-1.11-0.64-1.846c0-0.925,0.334-1.688,1.001-2.29s1.552-0.903,2.651-0.903c1.158,0,2.086,0.3,2.783,0.898s1.045,1.403,1.045,2.412h-2.764c0-0.859-0.357-1.289-1.074-1.289c-0.293,0-0.533,0.091-0.723,0.273s-0.283,0.437-0.283,0.762c0,0.234,0.104,0.441,0.313,0.62s0.699,0.435,1.475,0.767c1.127,0.417,1.922,0.881,2.388,1.392s0.698,1.174,0.698,1.987C33.746,29.005,33.391,29.763,32.682,30.336z"></path>
</svg>
`

export const icon_indesign = `
<svg xmlns="http://www.w3.org/2000/svg" x="0px" y="0px" width="100" height="100" viewBox="0 0 48 48">
<path fill="#E91E63" d="M5,10c0-2.209,1.791-4,4-4h28c2.209,0,4,1.791,4,4v28c0,2.209-1.791,4-4,4H9c-2.209,0-4-1.791-4-4V10z"></path><path fill="#16020B" d="M26.283,22.553c-0.508,0-0.879,0.205-1.113,0.615s-0.352,1.14-0.352,2.188v0.732c0,1.042,0.111,1.77,0.332,2.183c0.221,0.413,0.596,0.62,1.123,0.62c0.547,0,0.961-0.244,1.24-0.732v-4.824C27.24,22.813,26.83,22.553,26.283,22.553z"></path><path fill="#16020B" d="M8,9v30h30V9H8z M20.141,31H17.27V16.781h2.871V31z M30.297,31h-2.51l-0.127-1.074c-0.566,0.847-1.295,1.27-2.188,1.27c-1.107,0-1.952-0.423-2.534-1.27s-0.88-2.09-0.894-3.73v-0.801c0-1.731,0.293-3.024,0.879-3.877s1.439-1.279,2.559-1.279c0.814,0,1.49,0.352,2.031,1.055V16h2.783V31z"></path>
</svg>
`

export const icon_illustrator = `
<svg xmlns="http://www.w3.org/2000/svg" x="0px" y="0px" width="100" height="100" viewBox="0 0 48 48">
<path fill="#FF5722" d="M6,10c0-2.209,1.791-4,4-4h28c2.209,0,4,1.791,4,4v28c0,2.209-1.791,4-4,4H10c-2.209,0-4-1.791-4-4V10z"></path><path fill="#1C0802" d="M9,9v30h30V9H9z M23.691,31l-0.762-2.91h-3.916L18.252,31h-3.037l4.443-14.219h2.627L26.758,31H23.691z M30.85,31h-2.773V20.434h2.773V31z M30.552,18.754c-0.271,0.28-0.636,0.42-1.099,0.42s-0.828-0.14-1.099-0.42s-0.405-0.632-0.405-1.055c0-0.43,0.137-0.781,0.41-1.055s0.639-0.41,1.094-0.41s0.82,0.137,1.094,0.41s0.41,0.625,0.41,1.055C30.957,18.122,30.822,18.474,30.552,18.754z"></path><path fill="#1C0802" d="M19.639 25.697L22.295 25.697 20.967 20.629z"></path>
</svg>
`


/** 大屏 / digitalscreen 图标（来自 funxdata/ui/icons ic.svg 的 digitalscreen glyph）。 */
export const icon_digitalscreen = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">
  <g transform="translate(0 850) scale(1 -1)" fill="#334155">
    <path d="M1000 529.1666666666667V70.8333333333334C1000 -32.5416666666667 915.875 -116.6666666666666 812.5 -116.6666666666666H604.1666666666666C592.6666666666666 -116.6666666666666 583.3333333333333 -107.3333333333333 583.3333333333333 -95.8333333333333S592.6666666666666 -75 604.1666666666666 -75H812.5C892.9166666666666 -75 958.3333333333331 -9.5833333333333 958.3333333333331 70.8333333333334V529.1666666666667C958.3333333333331 609.5833333333334 892.9166666666666 675 812.5 675H187.5C107.0833333333333 675 41.6666666666667 609.5833333333334 41.6666666666667 529.1666666666667V487.5C41.6666666666667 476 32.3333333333333 466.6666666666667 20.8333333333333 466.6666666666667S0 476 0 487.5V529.1666666666667C0 632.5416666666666 84.125 716.6666666666666 187.5 716.6666666666666H812.5C915.875 716.6666666666666 1000 632.5416666666666 1000 529.1666666666667zM41.6666666666667 -33.3333333333333C18.6666666666667 -33.3333333333333 0 -52 0 -75S18.6666666666667 -116.6666666666666 41.6666666666667 -116.6666666666666S83.3333333333333 -97.9999999999999 83.3333333333333 -75S64.6666666666667 -33.3333333333333 41.6666666666667 -33.3333333333333zM20.8333333333333 175C9.3333333333333 175 0 165.6666666666668 0 154.1666666666668S9.3333333333333 133.3333333333334 20.8333333333333 133.3333333333334C147.2083333333333 133.3333333333334 250 30.5416666666667 250 -95.8333333333333C250 -107.3333333333333 259.3333333333333 -116.6666666666666 270.8333333333333 -116.6666666666666S291.6666666666667 -107.3333333333333 291.6666666666667 -95.8333333333333C291.6666666666667 53.5 170.1666666666666 175 20.8333333333333 175zM22.7916666666667 383.3333333333334C11.2916666666667 383.3333333333334 1.9583333333333 374 1.9583333333333 362.5S11.2916666666667 341.6666666666667 22.7916666666667 341.6666666666667C262.9583333333333 341.6666666666667 458.3333333333333 145.4166666666666 458.3333333333333 -95.8333333333333C458.3333333333333 -107.3333333333333 467.6666666666666 -116.6666666666666 479.1666666666666 -116.6666666666666S500 -107.3333333333333 500 -95.8333333333333C500 168.3750000000001 285.9166666666667 383.3333333333334 22.7916666666667 383.3333333333334z"/>
  </g>
</svg>
`;

export const icon_default = `
<svg xmlns="http://www.w3.org/2000/svg" width="90" height="90" viewBox="0 0 90 90">
  <path fill="#000000" fill-rule="evenodd" d="M 39 9 L 38 10 L 32 11 L 24 15 L 15 24 L 11 32 L 10 38 L 9 39 L 9 50 L 10 51 L 11 57 L 15 65 L 24 74 L 32 78 L 38 79 L 39 80 L 50 80 L 51 79 L 57 78 L 65 74 L 74 65 L 78 57 L 79 51 L 80 50 L 80 39 L 79 38 L 78 32 L 74 24 L 65 15 L 57 11 L 51 10 L 50 9 Z M 40 14 L 49 14 L 50 15 L 53 15 L 63 20 L 71 29 L 73 33 L 73 35 L 74 36 L 74 39 L 75 40 L 75 49 L 74 50 L 74 53 L 69 63 L 60 71 L 56 73 L 54 73 L 53 74 L 50 74 L 49 75 L 40 75 L 39 74 L 36 74 L 26 69 L 18 60 L 16 56 L 16 54 L 15 53 L 15 50 L 14 49 L 14 40 L 15 39 L 15 36 L 20 26 L 29 18 L 33 16 L 35 16 L 36 15 L 39 15 Z M 43 66 L 42 67 L 42 70 L 43 71 L 46 71 L 47 70 L 47 67 L 46 66 Z M 64 54 L 63 55 L 63 58 L 64 59 L 66 59 L 68 57 L 68 56 L 66 54 Z M 43 54 L 42 55 L 42 58 L 43 59 L 46 59 L 47 58 L 47 55 L 46 54 Z M 23 54 L 21 56 L 21 57 L 23 59 L 25 59 L 26 58 L 26 55 L 25 54 Z M 54 48 L 52 50 L 52 51 L 54 53 L 56 53 L 57 52 L 57 49 L 56 48 Z M 33 48 L 32 49 L 32 52 L 33 53 L 35 53 L 37 51 L 37 50 L 35 48 Z M 43 42 L 42 43 L 42 46 L 43 47 L 46 47 L 47 46 L 47 43 L 46 42 Z M 54 36 L 52 38 L 52 39 L 54 41 L 56 41 L 57 40 L 57 37 L 56 36 Z M 33 36 L 32 37 L 32 40 L 33 41 L 35 41 L 37 39 L 37 38 L 35 36 Z M 64 30 L 63 31 L 63 34 L 64 35 L 66 35 L 68 33 L 68 32 L 66 30 Z M 43 30 L 42 31 L 42 34 L 43 35 L 46 35 L 47 34 L 47 31 L 46 30 Z M 23 30 L 21 32 L 21 33 L 23 35 L 25 35 L 26 34 L 26 31 L 25 30 Z M 43 18 L 42 19 L 42 22 L 43 23 L 46 23 L 47 22 L 47 19 L 46 18 Z"/>
</svg>`

/**
 * 根据软件名称返回对应的图标 SVG 字符串
 */
export const getDesignIcon = (name: string): string=> {
  const lower = name.toLowerCase();
  if (lower.includes("coreldraw")) return icon_coreldraw;
  if (lower.includes("photoshop")) return icon_photoshop;
  if (lower.includes("indesign")) return icon_indesign;
  if (lower.includes("illustrator")) return icon_illustrator;
  // 可继续添加更多匹配
  return icon_default; // 默认图标
}

/**
 * 根据文件扩展名返回对应的 SVG 图标
 */
export const getDesignIconByExtension = (filename: string): string => {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  switch (ext) {
    case 'cdr': return icon_coreldraw;
    case 'psd': return icon_photoshop;
    case 'indd': return icon_indesign;
    case 'ai': return icon_illustrator;
    default: return icon_default;
  }
};

/** ArtCraft 系设计软件通用角标图标（软件名首字母/缩写 + 品牌色底）。 */
const craftBadgeIcon = (label: string, bg: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect x="3" y="3" width="42" height="42" rx="9" fill="${bg}"/><text x="24" y="29" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" font-weight="700" fill="#ffffff">${label}</text></svg>`;

const craftIcons: Record<string, string> = {
  cadcraft: craftBadgeIcon("CAD", "#2563eb"),
  deckcraft: craftBadgeIcon("DECK", "#ea580c"),
  designcraft: craftBadgeIcon("DSGN", "#16a34a"),
  effectcraft: craftBadgeIcon("FX", "#db2777"),
  filmcraft: craftBadgeIcon("FILM", "#7c3aed"),
  pdfcraft: craftBadgeIcon("PDF", "#dc2626"),
  photocraft: craftBadgeIcon("PHOTO", "#0891b2"),
  vectorcraft: craftBadgeIcon("VEC", "#b45309"),
};

/** 优先按设计类型的 icon 字段（如 digitalscreen / cadcraft 等）选择图标，否则回退扩展名匹配。 */
export const getDesignIconByType = (iconName: string, filename: string): string => {
  const icon = (iconName || '').trim().toLowerCase();
  if (icon === 'digitalscreen') return icon_digitalscreen;
  if (craftIcons[icon]) return craftIcons[icon];
  return getDesignIconByExtension(filename);
};

// ---- 由 src/view/project.ts 迁入 ----
export const project_card_tpl = `
  <% it.projects.forEach(function(rowitem){ %>
    <%~ include("tpl_project_card", {
      uuid: rowitem.uuid || '',
      name: rowitem.name || '未命名',
      cover: rowitem.cover || '${DEFAULT_COVER}',
      icon: 'https://book.funxdata.com/public/img/webmanage/AI.png',
      updated_at: rowitem.updated_at ? new Date(rowitem.updated_at).toLocaleString() : ''
    }) %>
  <% }) %>
`;

// ---- 由 src/view/setting.ts 迁入 ----
export const workspace_setting_tpl = `
<%~ include("tpl_setting_list", {
  items: [
    {
      key: "setup_name",
      title: "项目名称",
      value: it.projectinfo.name,
      button: { key: "setup_name_edit", id: "setup_name_edit", title: "编辑名称", size: "md" }
    },
    {
      key: "setup_avator",
      title: "项目封面",
      description: "支持 2M 以内的 JPG PNG 图片格式",
      avatar: it.projectinfo.cover || "${DEFAULT_COVER}",
      accept: ".jpeg,.jpg,.png",
      button: { key: "avator_edit", id: "avator_edit", title: "上传封面", size: "md" }
    },
    {
      key: "setup_description",
      title: "项目简介",
      value: it.projectinfo.description || "暂无填写项目简介",
      button: { key: "description_edit", id: "description_edit", title: "编辑信息", size: "md" }
    },
    {
      key: "setup_filing",
      title: "项目归档",
      description: "注：项目未完成前，请不要归档！",
      button: { key: "filing_btn", id: "filing_btn", title: "归档项目", size: "md" }
    },
    {
      key: "setup_del",
      title: "删除项目",
      description: "删除项目后，项目文件将永久删除，所有成员将无法访问项目文件。",
      button: { key: "del_btn", id: "del_btn", title: "删除项目", size: "md", variant: "error" }
    }
  ]
}) %>
`;
