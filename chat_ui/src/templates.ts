// chat_ui 页面模板：template 共享 chat 组件 + 本项目的业务模板。
import type { Tpl } from "@funxdata/pages/tplstype";
import { chattpl as chat_page_tpl } from "@funxdata/template/uitpl";
import {
  tpl_chat_action_bar,
  tpl_chat_attachment,
  tpl_chat_branch_picker,
  tpl_chat_composer,
  tpl_chat_edit_composer,
  tpl_chat_error,
  tpl_chat_loading,
  tpl_chat_message,
  tpl_chat_message_part,
  tpl_chat_model_selector,
  tpl_chat_reasoning,
  tpl_chat_sources,
  tpl_chat_suggestions,
  tpl_chat_thread,
  tpl_chat_thread_header,
  tpl_chat_thread_list,
  tpl_chat_thread_list_item,
  tpl_chat_tool_call,
  tpl_chat_welcome,
} from "@funxdata/template/uicomps";

/** 页面入口：使用 template 的 chattpl，业务区块通过 slots 注入。 */
export const app_tpl = `<%~ include("chattpl", it) %>`;

/** 左侧会话栏外壳；结构对齐 template 的 tpl_chat_thread_list。 */
export const chat_sidebar_shell_tpl = `
<aside id="chat-slidebar" class="tpl-chat-thread-list flex flex-col gap-2 p-3 bg-background border" aria-label="会话列表">
  <div class="flex items-center justify-between">
    <span class="font-medium">对话</span>
    <a class="vg-btn btn-icons btn-size-sm" id="new_chat_btn" href="/chat" aria-label="新建对话">
      <i class="vg-icon icon-plus" aria-hidden="true"></i>
    </a>
  </div>
  <input class="vg-input input-size-sm" type="search" placeholder="搜索对话"
         aria-label="搜索对话" autocomplete="off" id="search_chat">
  <div class="chat-slidebar-info flex flex-col gap-2 flex-1 min-h-0 overflow-y-auto" data-chat-thread-items></div>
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
<div class="tpl-chat-composer p-3 border aui-composer-root">
  <div class="flex flex-col gap-2 p-3 border rounded-xl bg-background">
    <div class="aui-composer-attachments flex flex-wrap gap-2" data-chat-attachments></div>
    <textarea class="vg-textarea-value" rows="2"
              aria-label="输入消息"
              data-chat-input
              data-chat-enter="send"
              data-chat-max-height="220"
              placeholder="发送信息... ( / 插件)"></textarea>
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2">
        <button class="vg-btn btn-icons btn-size-sm aui-composer-add-attachment" type="button"
                data-chat-action="attach" aria-label="添加附件">
          <i class="vg-icon icon-paperclip" aria-hidden="true"></i>
        </button>
        <button class="vg-btn btn-size-sm" type="button" data-chat-action="model" aria-label="选择模型">
          <span>模型</span>
          <i class="vg-icon icon-down ml-4" aria-hidden="true"></i>
        </button>
        <button class="vg-btn btn-icons btn-size-sm" type="button" data-chat-action="voice" aria-label="语音输入">
          <i class="vg-icon icon-microphone" aria-hidden="true"></i>
        </button>
      </div>
      <button class="vg-btn btn-type-brand btn-size-sm aui-composer-send" type="button"
              data-chat-action="send" aria-label="发送消息" disabled>发送</button>
    </div>
  </div>
</div>
`;

// ---- 由 src/view/chat_msg.ts 迁入 ----
export const user_msg_tpl = `
<div class="flex justify-end" data-role="user" data-message-id="<%= it.messageId %>">
  <article class="tpl-chat-message flex flex-col gap-2">
    <div class="flex items-center justify-end gap-2">
      <span class="text-sm font-medium">你</span>
      <span class="vg-avatar avatar-size-sm"><span class="vg-avatar-bg">U</span></span>
    </div>
    <div class="tpl-chat-bubble p-3 rounded-xl bg-gray-50" data-chat-bubble>
      <%~ it.content %>
    </div>
    <div class="tpl-chat-action-bar flex items-center justify-end gap-2">
      <button class="vg-btn btn-icons btn-size-sm" type="button" data-chat-action="copy" aria-label="复制">
        <i class="vg-icon icon-copy" aria-hidden="true"></i>
      </button>
    </div>
  </article>
</div>
`;

export const assistant_msg_tpl = `
<div class="flex justify-start" data-role="assistant" data-message-id="<%= it.messageId %>">
  <article class="tpl-chat-message flex flex-col gap-2">
    <div class="flex items-center gap-2">
      <span class="vg-avatar avatar-size-sm"><span class="vg-avatar-bg">AI</span></span>
      <span class="text-sm font-medium">助手</span>
      <% if (it.duration) { %>
        <span class="font-size-12 text-muted-foreground"><%= it.duration %></span>
      <% } %>
    </div>
    <div class="tpl-chat-bubble p-3 rounded-xl bg-background border" data-chat-bubble>
      <%~ it.content %>
    </div>
    <div class="tpl-chat-action-bar flex items-center gap-2">
      <button class="vg-btn btn-icons btn-size-sm" type="button" data-chat-action="copy" aria-label="复制">
        <i class="vg-icon icon-copy" aria-hidden="true"></i>
      </button>
      <button class="vg-btn btn-icons btn-size-sm" type="button" data-chat-action="regenerate" aria-label="重新生成">
        <i class="vg-icon icon-anew" aria-hidden="true"></i>
      </button>
      <button class="vg-btn btn-icons btn-size-sm" type="button" data-chat-action="like" aria-label="有帮助">
        <i class="vg-icon icon-thumb-up" aria-hidden="true"></i>
      </button>
      <button class="vg-btn btn-icons btn-size-sm" type="button" data-chat-action="dislike" aria-label="没帮助">
        <i class="vg-icon icon-thumb-down" aria-hidden="true"></i>
      </button>
    </div>
  </article>
</div>
`;

// ---- 由 src/view/header.ts 迁入 ----
export const header_tpl = `
<button id="chat-sidebar-toggle" class="vg-btn btn-icons btn-size-sm md:hidden" type="button" aria-label="打开侧栏">
  <i class="vg-icon icon-layout-left" aria-hidden="true"></i>
</button>
<button id="chat-sidebar-toggle-desktop" class="vg-btn btn-icons btn-size-sm hidden md:flex" type="button" aria-label="隐藏侧栏">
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
       href="/chat?uid=<%= session.id %>"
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
  <button id="slidebar-load-more" class="text-muted-foreground hover:text-foreground hover:bg-muted flex h-8 items-center justify-center rounded-md text-sm transition-colors mt-1 px-2.5">
    加载更多
  </button>
  <% } %>
</div>
`;

// ---- 由 src/view/tabs.ts 迁入 ----
// src/view/tabs.ts
export const slidebar_btn_tips = `
<div class="slidebar-context-menu bg-background border border-border rounded-md shadow-lg py-1 min-w-[120px] z-50">
  <button class="flex w-full items-center px-3 py-1.5 pl-8 text-sm text-foreground hover:bg-muted gap-x-1" data-action="pin">
    &nbsp;&nbsp;<%= it.is_pinned ? '取消置顶' : '置顶' %>
  </button>
  <button class="flex w-full items-center px-3 py-1.5 pl-8 text-sm text-foreground hover:bg-muted gap-x-1" data-action="archive">
    &nbsp;&nbsp;<%= it.is_archived ? '取消归档' : '归档' %>
  </button>
</div>
`;

export const templates: Record<string, string> = {
  chattpl: chat_page_tpl,
  tpl_chat_thread,
  tpl_chat_thread_header,
  tpl_chat_thread_list,
  tpl_chat_thread_list_item,
  tpl_chat_welcome,
  tpl_chat_message,
  tpl_chat_message_part,
  tpl_chat_action_bar,
  tpl_chat_branch_picker,
  tpl_chat_attachment,
  tpl_chat_reasoning,
  tpl_chat_tool_call,
  tpl_chat_sources,
  tpl_chat_error,
  tpl_chat_loading,
  tpl_chat_edit_composer,
  tpl_chat_composer,
  tpl_chat_model_selector,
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
