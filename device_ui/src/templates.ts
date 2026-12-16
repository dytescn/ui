// src/templates.ts
// 注册 @funxdata/template 中本页面用到的结构组件，供 include() 使用。
import type { Tpl } from "@funxdata/pages/tplstype";
import {
  tpl_action,
  tpl_dialog_alert,
  tpl_dialog_confirm,
  tpl_dialog_form,
  tpl_page_empty,
  tpl_page_error,
  tpl_page_header,
  tpl_search,
} from "@funxdata/template/uicomps";

export const templates: Record<string, string> = {
  tpl_action,
  tpl_dialog_alert,
  tpl_dialog_confirm,
  tpl_dialog_form,
  tpl_page_empty,
  tpl_page_error,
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

export const app_tpl = `
<div class="tpl-page device-page" data-page="device">
  <style>
    .device-card .tpl-card-body{align-items:flex-start;}
    .device-card .tpl-card-main{min-width:0;flex:1;}
    .device-card-actions{display:flex;align-items:center;gap:.375rem;padding:.5rem .75rem .625rem;border-top:1px solid var(--border-color-100,#eef1f5);}
    .device-card-actions .vg-btn{display:inline-flex;align-items:center;justify-content:center;gap:.25rem;}
    .device-card-delete:hover{color:#dc2626;border-color:#fca5a5;}
    .device-type-tag{display:inline-flex;align-items:center;padding:.0625rem .375rem;border-radius:.25rem;background:var(--color-gray-100,#f3f4f6);color:var(--color-gray-600,#4b5563);font-size:.6875rem;font-weight:500;line-height:1.4;vertical-align:middle;margin-left:.375rem;}
    .device-status{flex:none;display:inline-flex;align-items:center;gap:.25rem;font-size:.75rem;color:var(--color-gray-500,#6b7280);}
    .device-status::before{content:"";width:.4375rem;height:.4375rem;border-radius:9999px;background:#d1d5db;}
    .device-status.is-on{color:#047857;}
    .device-status.is-on::before{background:#10b981;}
    .device-status.is-off::before{background:#9ca3af;}
    .device-load-more{display:flex;align-items:center;justify-content:center;gap:.5rem;padding:.875rem 0 .25rem;color:var(--color-gray-500,#6b7280);font-size:.8125rem}
    .device-load-more-btn{display:inline-flex;align-items:center;gap:.25rem}
    .device-form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.75rem 1rem;}
    .device-form-field{display:flex;flex-direction:column;gap:.375rem;min-width:0;}
    .device-form-field.is-full{grid-column:1 / -1;}
    .device-form-label{font-size:.8125rem;font-weight:500;color:var(--color-gray-700,#374151);}
    .device-form-label em{color:#dc2626;font-style:normal;margin-left:.125rem;}
    .device-form-field .vg-input,.device-form-field .vg-textarea{width:100%;}
    .device-form-field select.vg-input{width:100%;height:2.25rem;padding:0 .5rem;border:1px solid var(--border-color-100,#e5e7eb);border-radius:.375rem;background:#fff;color:var(--color-gray-800,#1f2937);font-size:.8125rem;}
    .device-form-field textarea.vg-textarea-value{min-height:5.5rem;resize:vertical;}
    .device-form-error{min-height:1rem;margin:0;color:#dc2626;font-size:.75rem;}
  </style>
  <%~ include("tpl_page_header", it) %>

  <div class="tpl-page-toolbar">
    <div class="row align-center w-auto gap-8" id="device-type-tabs">
      <% it.types.forEach(function(t){ %>
        <button class="vg-btn btn-size-sm<%= t.value === it.activeType ? ' btn-type-brand' : '' %>"
                type="button" data-type="<%= t.value %>"><%= t.label %></button>
      <% }) %>
    </div>
    <div class="flex1"></div>
    <%~ include("tpl_search", it.search) %>
    <%~ include("tpl_action", it.addAction) %>
  </div>

  <div class="tpl-page-body">
    <section class="tpl-page-section">
      <div id="device-cards-content" class="tpl-grid overflow-y set-scrollbar"></div>
      <div id="device-load-more" class="device-load-more"></div>
    </section>
  </div>
  <div id="device-drawer-root"></div>
</div>
`;

export const card_tpl = `
<% it.lists.forEach(function(row){ %>
  <div class="tpl-card device-card" data-id="<%= row.id %>" data-uuid="<%= row.uuid %>">
    <div class="tpl-card-body">
      <div class="tpl-card-main">
        <p class="tpl-card-name" title="<%= row.name %>"><%= row.name %><span class="device-type-tag"><%= row.type_label %></span></p>
        <% if (row.address) { %>
          <p class="tpl-card-meta"><%= row.address %><%= row.protocol ? ' · ' + row.protocol : '' %></p>
        <% } %>
        <% if (row.model_text) { %>
          <p class="tpl-card-meta"><%= row.model_text %></p>
        <% } %>
        <% if (row.location) { %>
          <p class="tpl-card-meta">位置：<%= row.location %></p>
        <% } %>
      </div>
      <span class="device-status <%= row.status === 1 ? 'is-on' : 'is-off' %>"><%= row.status_text %></span>
    </div>
    <div class="device-card-actions">
      <button class="vg-btn btn-size-sm btn-type-brand" type="button" data-action="manage">
        <i class="vg-icon icon-message" aria-hidden="true"></i><span>管理</span>
      </button>
      <button class="vg-btn btn-size-sm" type="button" data-action="edit">
        <i class="vg-icon icon-edit" aria-hidden="true"></i><span>编辑</span>
      </button>
      <button class="vg-btn btn-size-sm device-card-delete" type="button" data-action="delete">
        <i class="vg-icon icon-delete" aria-hidden="true"></i><span>删除</span>
      </button>
    </div>
  </div>
<% }) %>
`;

/** 设备绑定 / 编辑抽屉：基于原生 dialog 的 vg-drawers 结构。 */
export const device_drawer_tpl = `
<dialog class="vg-drawers vg-drawers--end" id="device-edit-drawer"
        aria-labelledby="device-edit-drawer-title"
        data-drawer-backdrop="true" data-drawer-keyboard="true" data-drawer-scroll="false">
  <div class="vg-drawers-header">
    <h5 class="vg-drawers-title" id="device-edit-drawer-title"><%= it.title %></h5>
    <button class="vg-btn btn-icons btn-size-sm" type="button" data-drawer-close aria-label="关闭">
      <i class="vg-icon icon-close" aria-hidden="true"></i>
    </button>
  </div>
  <div class="vg-drawers-body"><%~ it.body %></div>
  <div class="vg-drawers-footer"><%~ it.footer %></div>
</dialog>
`;

/** 设备表单：基本信息、网络、登录、其他。 */
export const device_form_tpl = `
<div class="device-form-grid">
  <label class="device-form-field">
    <span class="device-form-label">设备名称 <em>*</em></span>
    <div class="vg-input input-size-md">
      <input data-field="name" type="text" maxlength="120"
             placeholder="例如：前台打印机" value="<%= it.name %>" autocomplete="off">
    </div>
  </label>
  <label class="device-form-field">
    <span class="device-form-label">设备分类</span>
    <select data-field="device_type">
      <% it.type_options.forEach(function(opt){ %>
        <option value="<%= opt.value %>" <%= opt.value === it.device_type ? 'selected' : '' %>><%= opt.label %></option>
      <% }) %>
    </select>
  </label>
  <label class="device-form-field">
    <span class="device-form-label">品牌</span>
    <div class="vg-input input-size-md">
      <input data-field="brand" type="text" maxlength="120" placeholder="例如：HP / Apple"
             value="<%= it.brand %>" autocomplete="off">
    </div>
  </label>
  <label class="device-form-field">
    <span class="device-form-label">型号</span>
    <div class="vg-input input-size-md">
      <input data-field="model" type="text" maxlength="120" placeholder="例如：LaserJet 1020"
             value="<%= it.model %>" autocomplete="off">
    </div>
  </label>
  <label class="device-form-field">
    <span class="device-form-label">序列号</span>
    <div class="vg-input input-size-md">
      <input data-field="serial_number" type="text" maxlength="120" placeholder="设备序列号"
             value="<%= it.serial_number %>" autocomplete="off">
    </div>
  </label>
  <label class="device-form-field">
    <span class="device-form-label">位置</span>
    <div class="vg-input input-size-md">
      <input data-field="location" type="text" maxlength="120" placeholder="例如：3 楼会议室"
             value="<%= it.location %>" autocomplete="off">
    </div>
  </label>
  <label class="device-form-field">
    <span class="device-form-label">IP / 主机名</span>
    <div class="vg-input input-size-md">
      <input data-field="ip" type="text" maxlength="120" placeholder="例如：192.168.1.20"
             value="<%= it.ip %>" autocomplete="off">
    </div>
  </label>
  <label class="device-form-field">
    <span class="device-form-label">协议</span>
    <div class="vg-input input-size-md">
      <input data-field="protocol" type="text" maxlength="40" placeholder="tcp / http / https / snmp"
             value="<%= it.protocol %>" autocomplete="off">
    </div>
  </label>
  <label class="device-form-field">
    <span class="device-form-label">端口</span>
    <div class="vg-input input-size-md">
      <input data-field="port" type="number" min="0" max="65535" placeholder="0"
             value="<%= it.port %>" autocomplete="off">
    </div>
  </label>
  <label class="device-form-field">
    <span class="device-form-label">登录账号</span>
    <div class="vg-input input-size-md">
      <input data-field="account" type="text" maxlength="120" placeholder="登录账号"
             value="<%= it.account %>" autocomplete="off">
    </div>
  </label>
  <label class="device-form-field">
    <span class="device-form-label">登录密码</span>
    <div class="vg-input input-size-md">
      <input data-field="password" type="password" maxlength="200"
             placeholder="<%= it.password_placeholder %>" value="" autocomplete="new-password">
    </div>
  </label>
  <label class="device-form-field">
    <span class="device-form-label">状态</span>
    <select data-field="status">
      <option value="1" <%= it.status === "1" ? 'selected' : '' %>>启用</option>
      <option value="0" <%= it.status === "0" ? 'selected' : '' %>>停用</option>
    </select>
  </label>
  <label class="device-form-field is-full">
    <span class="device-form-label">描述</span>
    <div class="vg-textarea">
      <textarea data-field="description" class="vg-textarea-value" rows="3" maxlength="1000"
                placeholder="设备用途、配置等说明"><%= it.description %></textarea>
    </div>
  </label>
  <label class="device-form-field is-full">
    <span class="device-form-label">备注</span>
    <div class="vg-input input-size-md">
      <input data-field="remark" type="text" maxlength="500" placeholder="备注信息"
             value="<%= it.remark %>" autocomplete="off">
    </div>
  </label>
</div>
<p class="device-form-error" data-role="error"></p>
`;
