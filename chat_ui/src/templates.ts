// chat_ui 页面模板：template 共享 chat 组件 + 本项目的业务模板。
import type { Tpl } from "@funxdata/pages/tplstype";
import { chattpl as chat_page_tpl } from "@funxdata/template/uitpl";
import {
  tpl_alert,
  tpl_chat_suggestions,
  tpl_chat_thread,
  tpl_chat_welcome,
} from "@funxdata/template/uicomps";

/** 页面入口：使用 template 的 chattpl，业务区块通过 slots 注入。 */
export const app_tpl = `<%~ include("chattpl", it) %>`;

/** 左侧会话栏外壳；结构对齐 template 的 tpl_chat_thread_list。 */
export const chat_sidebar_shell_tpl = `
<aside id="chat-slidebar" class="tpl-chat-thread-list flex flex-col gap-2 p-3 bg-background border" aria-label="会话列表">
  <div class="flex items-center justify-between">
    <span class="font-medium">对话</span>
    <a class="vg-btn btn-icons btn-size-sm" id="new_chat_btn" href="/chat" rel="external" aria-label="新建对话">
      <i class="vg-icon icon-plus" aria-hidden="true"></i>
    </a>
  </div>
  <input class="vg-input input-size-sm" type="search" placeholder="搜索对话"
         aria-label="搜索对话" autocomplete="off" id="search_chat">
  <div class="chat-slidebar-info flex flex-col gap-2 flex-1 overflow-y-auto" data-chat-thread-items></div>
</aside>
`;

/** 顶栏外壳；内容由 header_init 填充。 */
export const chat_header_shell_tpl = `
<header id="chat-header" class="tpl-chat-thread-header flex items-center justify-between p-3 border"></header>
`;

/** 底部输入区外壳；内容由 chat_form_init 填充。 */
export const chat_composer_shell_tpl = `
<div id="chat-footer" class="shrink-0"></div>
`;

/** 单条消息分发：按 role 选择模板。 */
export const chat_message_tpl = `
<% if (it.role === 'user') { %>
  <%~ include("user_msg_tpl", it) %>
<% } else { %>
  <%~ include("assistant_msg_tpl", it) %>
<% } %>
`;

// ---- 由 src/view/chat_form.ts 迁入 ----
export const chat_form_tpl = `
<style>
.tpl-chat-composer.is-dragover > div{border-color:var(--theme-brand);border-style:dashed;background-color:color-mix(in srgb,var(--theme-brand) 4%,var(--bg-white))}
.tpl-chat-message-files{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:.5rem}
.tpl-chat-message-files:first-child{margin-top:0}
/* AI 回复 Markdown：复用 funxmark 的 .markdown-body，按聊天气泡收紧排版 */
.tpl-chat-bubble.markdown-body{font-family:inherit;font-size:.875rem;line-height:1.7;color:var(--color-gray-800);word-wrap:anywhere;-webkit-text-size-adjust:auto}
.tpl-chat-bubble.markdown-body > :first-child{margin-top:0}
.tpl-chat-bubble.markdown-body > :last-child{margin-bottom:0}
.tpl-chat-bubble.markdown-body p{font-size:inherit;line-height:inherit;margin:0 0 .625rem}
.tpl-chat-bubble.markdown-body h1,
.tpl-chat-bubble.markdown-body h2,
.tpl-chat-bubble.markdown-body h3,
.tpl-chat-bubble.markdown-body h4,
.tpl-chat-bubble.markdown-body h5,
.tpl-chat-bubble.markdown-body h6{font-weight:600;line-height:1.4;color:var(--color-gray-900);margin:1rem 0 .5rem;padding:0;border:0;letter-spacing:normal}
.tpl-chat-bubble.markdown-body h1{font-size:1.25rem}
.tpl-chat-bubble.markdown-body h2{font-size:1.0625rem}
.tpl-chat-bubble.markdown-body h3,.tpl-chat-bubble.markdown-body h4{font-size:.9375rem}
.tpl-chat-bubble.markdown-body h5,.tpl-chat-bubble.markdown-body h6{font-size:.875rem}
.tpl-chat-bubble.markdown-body ul,
.tpl-chat-bubble.markdown-body ol{margin:0 0 .625rem;padding-left:1.375rem}
.tpl-chat-bubble.markdown-body ul ul,.tpl-chat-bubble.markdown-body ul ol,.tpl-chat-bubble.markdown-body ol ul,.tpl-chat-bubble.markdown-body ol ol{margin-top:.25rem;margin-bottom:.25rem}
.tpl-chat-bubble.markdown-body li + li{margin-top:.1875rem}
.tpl-chat-bubble.markdown-body blockquote{margin:.625rem 0;padding:.375rem .75rem;border-left:3px solid var(--theme-brand);background-color:var(--bg-gray-50);border-radius:0 .375rem .375rem 0;color:var(--color-gray-600)}
.tpl-chat-bubble.markdown-body pre,
.tpl-chat-bubble.markdown-body .tpl-chat-code{margin:.625rem 0;padding:.75rem .875rem;font-size:.8125rem;line-height:1.6;color:var(--fm-code-fg,#e5e7eb);background-color:var(--fm-code-bg,#0f172a);border:1px solid var(--fm-code-border,#1e293b);border-radius:.5rem}
.tpl-chat-bubble.markdown-body code{font-size:.8125em;padding:.1rem .35rem;white-space:break-spaces}
.tpl-chat-bubble.markdown-body pre code{padding:0;font-size:inherit;color:inherit;background-color:transparent;border:0;white-space:pre}
.tpl-chat-bubble.markdown-body table{display:block;max-width:100%;margin:.625rem 0;overflow-x:auto;font-size:.8125rem;border-collapse:collapse}
.tpl-chat-bubble.markdown-body th,.tpl-chat-bubble.markdown-body td{padding:.375rem .5rem;border:1px solid var(--border-color-100)}
.tpl-chat-bubble.markdown-body th{font-weight:600;background-color:var(--bg-gray-50)}
.tpl-chat-bubble.markdown-body hr{margin:.875rem 0}
.tpl-chat-bubble.markdown-body a{color:var(--theme-brand);text-decoration:none}
.tpl-chat-bubble.markdown-body a:hover{text-decoration:underline}
.tpl-chat-bubble.markdown-body img{border-radius:.5rem}
</style>
<div class="tpl-chat-composer p-3 border">
  <div class="flex flex-col gap-2 p-3 border rounded-xl bg-background">
    <div class="flex flex-wrap gap-2" data-chat-attachments></div>
    <textarea class="vg-textarea-value" rows="2"
              aria-label="输入消息"
              data-chat-input
              data-chat-enter="send"
              data-chat-max-height="220"
              placeholder="发送信息... ( / 插件)"></textarea>
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2">
        <button class="vg-btn btn-icons btn-size-sm" type="button"
                data-chat-action="attach" aria-label="添加附件">
          <i class="vg-icon icon-paperclip" aria-hidden="true"></i>
        </button>
      </div>
      <button class="vg-btn btn-type-brand btn-size-sm" type="button"
              data-chat-action="send" aria-label="发送消息" disabled>发送</button>
    </div>
  </div>
</div>
`;

// ---- 由 src/view/chat_msg.ts 迁入 ----
export const user_msg_tpl = `
<div class="flex justify-end" data-role="user" data-message-id="<%= it.messageId %>" data-chat-files="<%= it.filesJson || '[]' %>">
  <article class="tpl-chat-message flex flex-col gap-2" data-role="user">
    <div class="flex items-center justify-end gap-2">
      <span class="text-sm font-medium">你</span>
      <span class="vg-avatar avatar-size-sm"><span class="vg-avatar-bg">U</span></span>
    </div>
    <div class="tpl-chat-bubble" data-chat-bubble>
      <% if (it.content) { %><div data-chat-text><%~ it.content %></div><% } %>
      <% if (it.files) { %><div class="tpl-chat-message-files"><%~ it.files %></div><% } %>
    </div>
    <div class="tpl-chat-action-bar flex items-center justify-end gap-2">
      <button class="vg-btn btn-icons btn-size-sm" type="button" data-chat-action="copy" aria-label="复制" title="复制">
        <i class="vg-icon icon-copy" aria-hidden="true"></i>
      </button>
    </div>
  </article>
</div>
`;

export const assistant_msg_tpl = `
<div class="flex justify-start" data-role="assistant" data-message-id="<%= it.messageId %>">
  <article class="tpl-chat-message flex flex-col gap-2" data-role="assistant">
    <div class="flex items-center gap-2">
      <span class="vg-avatar avatar-size-sm"><span class="vg-avatar-bg">AI</span></span>
      <span class="text-sm font-medium">助手</span>
      <% if (it.duration) { %>
        <span class="font-size-12 text-muted-foreground"><%= it.duration %></span>
      <% } %>
    </div>
    <div class="tpl-chat-bubble markdown-body" data-chat-bubble>
      <%~ it.content %>
    </div>
    <div class="tpl-chat-action-bar flex items-center gap-2">
      <button class="vg-btn btn-icons btn-size-sm" type="button" data-chat-action="copy" aria-label="复制" title="复制">
        <i class="vg-icon icon-copy" aria-hidden="true"></i>
      </button>
      <button class="vg-btn btn-icons btn-size-sm" type="button" data-chat-action="regenerate" aria-label="重新生成" title="重新生成">
        <i class="vg-icon icon-anew" aria-hidden="true"></i>
      </button>
    </div>
  </article>
</div>
`;

// ---- 由 src/view/header.ts 迁入 ----
export const header_tpl = `
<button id="chat-sidebar-toggle" class="vg-btn btn-icons btn-size-sm flex" type="button" aria-label="隐藏侧栏" title="隐藏侧栏">
  <i class="vg-icon icon-layout-left" aria-hidden="true"></i>
</button>
<div class="flex items-center gap-2 min-w-0 flex-1">
  <span id="chat-header-title" class="font-medium truncate cursor-pointer" title="点击修改标题"><%= it.title %></span>
</div>
<button id="chat-header-archive-btn" class="vg-btn btn-icons btn-size-sm" type="button" aria-label="归档对话">
  <i class="vg-icon icon-archive" aria-hidden="true"></i>
</button>
`;

// ---- 由 src/view/slidebar.ts 迁入 ----
export const slidebar_tpl = `
<div class="flex flex-col gap-0.5">
  <% it.groups.forEach(function(group){ %>
  <div class="font-size-12 text-muted-foreground px-2 pt-2"><%= group.label %></div>
  <% group.sessions.forEach(function(session){ %>
  <div class="relative group" data-thread-id="<%= session.id %>">
    <a class="tpl-chat-thread-item flex items-center justify-between p-2 rounded-lg text-left w-100% <%= session.id === it.currentUid ? 'is-active' : '' %>"
       href="/chat?uid=<%= session.id %>" rel="external"
       <%= session.id === it.currentUid ? 'aria-current="page"' : '' %>>
      <span class="text-sm text-overflow"><%= session.title %></span>
      <% if (session.time) { %><span class="font-size-12 text-muted-foreground"><%= session.time %></span><% } %>
    </a>
    <button class="chat-thread-more vg-btn btn-icons btn-size-sm absolute end-1 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100"
            type="button" data-thread-more="<%= session.id %>" aria-label="更多操作">
      <i class="vg-icon icon-dots" aria-hidden="true"></i>
    </button>
  </div>
  <% }) %>
  <% }) %>

  <% if (it.hasMore) { %>
  <button id="slidebar-load-more" class="vg-btn btn-size-sm flex h-8 items-center justify-center">
    加载更多
  </button>
  <% } %>
</div>
`;

// ---- 由 src/view/tabs.ts 迁入 ----
// src/view/tabs.ts
export const slidebar_btn_tips = `
<div class="slidebar-context-menu bg-background border rounded-md py-1" style="min-width:120px;">
  <button class="flex w-full items-center px-3 py-1 text-sm text-foreground gap-x-1" data-action="pin">
    &nbsp;&nbsp;<%= it.is_pinned ? '取消置顶' : '置顶' %>
  </button>
  <button class="flex w-full items-center px-3 py-1 text-sm text-foreground gap-x-1" data-action="archive">
    &nbsp;&nbsp;<%= it.is_archived ? '取消归档' : '归档' %>
  </button>
</div>
`;

export const templates: Record<string, string> = {
  chattpl: chat_page_tpl,
  // slots 已覆盖 threadList/header/message/composer，默认子组件无需注册。
  // welcome 插槽使用 template 的 tpl_chat_welcome，其内部依赖 suggestions。
  tpl_alert,
  tpl_chat_thread,
  tpl_chat_welcome,
  tpl_chat_suggestions,
  app_tpl,
  chat_sidebar_shell_tpl,
  chat_header_shell_tpl,
  chat_composer_shell_tpl,
  chat_message_tpl,
  chat_form_tpl,
  user_msg_tpl,
  assistant_msg_tpl,
  header_tpl,
  slidebar_tpl,
  slidebar_btn_tips,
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
