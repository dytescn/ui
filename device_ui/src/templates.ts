// src/templates.ts
// 注册 @funxdata/template 模板与设备业务模板，供 include() 使用。
import type { Tpl } from "@funxdata/pages/tplstype";
import {
  registerTemplateSet,
  templates as builtinTemplates,
} from "@funxdata/template/templates";

export const app_tpl = `
<div class="tpl-page device-page" data-page="device">
  <style>
    .device-card .tpl-card-body{align-items:flex-start;}
    .device-card .tpl-card-main{min-width:0;flex:1;}
    .device-card-actions{display:flex;align-items:center;gap:.375rem;padding:.5rem .75rem .625rem;border-top:1px solid var(--border-color-100,#eef1f5);}
    .device-card-actions .vg-btn{width:1.875rem;height:1.875rem;padding:0;display:inline-flex;align-items:center;justify-content:center;}
    .device-card-actions .vg-icon{font-size:.875rem;}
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
    .device-password-field{display:flex;align-items:center;gap:.375rem;}
    .device-password-field .vg-input{flex:1;min-width:0;}
    .device-password-toggle{flex:none;width:2.25rem;height:2.25rem;padding:0;display:inline-flex;align-items:center;justify-content:center;}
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
      <button class="vg-btn btn-size-sm btn-type-brand" type="button" data-action="manage"
              title="管理" aria-label="管理">
        <i class="vg-icon icon-message" aria-hidden="true"></i>
      </button>
      <button class="vg-btn btn-size-sm" type="button" data-action="edit"
              title="编辑" aria-label="编辑">
        <i class="vg-icon icon-edit" aria-hidden="true"></i>
      </button>
      <button class="vg-btn btn-size-sm device-card-delete" type="button" data-action="delete"
              title="删除" aria-label="删除">
        <i class="vg-icon icon-delete" aria-hidden="true"></i>
      </button>
    </div>
  </div>
<% }) %>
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
    <div class="device-password-field">
      <div class="vg-input input-size-md">
        <input data-field="password" type="password" maxlength="200"
               placeholder="<%= it.password_placeholder %>" value="<%= it.password %>"
               autocomplete="new-password">
      </div>
      <button class="vg-btn btn-size-sm device-password-toggle" type="button"
              data-role="password-toggle" aria-label="显示密码" title="显示密码"
              aria-pressed="false">
        <i class="vg-icon icon-eye" aria-hidden="true"></i>
      </button>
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

export const templates: Record<string, string> = {
  ...builtinTemplates,
  app_tpl,
  card_tpl,
  device_form_tpl,
};

/** 全量注册 template 模板与设备业务模板，sync / async 都能命中。 */
export const registerTemplates = (tpl: Tpl): void => {
  const target = tpl as unknown as Parameters<typeof registerTemplateSet>[0];
  registerTemplateSet(target, Object.keys(templates), templates);
};
