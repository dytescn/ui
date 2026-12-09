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

/** 左侧会话栏外壳；内容由 init_slidebar 填充。 */
export const chat_sidebar_shell_tpl = `
<div id="chat-slidebar" class="flex h-full flex-col overflow-hidden transition-all duration-200 w-65">
  <div class="mt-2 flex h-12 shrink-0 items-center transition-[padding] duration-200 px-6">
    <div class="vg-searchs searchs-size-sm">
      <div class="search-icons">
        <i class="vg-icon icon-search"></i>
      </div>
      <input placeholder="搜索" id="search_chat">
    </div>
  </div>
  <div class="mt-2 flex h-12 shrink-0 items-center transition-[padding] duration-200 px-6">
    <span class="text-foreground/90 ml-2 text-sm font-medium whitespace-nowrap transition-opacity duration-200">对话列表</span>
  </div>
  <div class="chat-slidebar-info flex-1 min-h-0 overflow-y-auto p-3"></div>
</div>
`;

/** 顶栏外壳；内容由 header_init 填充。 */
export const chat_header_shell_tpl = `
<div id="chat-header" class="flex h-12 shrink-0 items-center gap-2 px-4"></div>
`;

/** 底部输入区外壳；内容由 chat_form_init 填充。 */
export const chat_composer_shell_tpl = `
<div id="chat-footer" class="shrink-0 px-4 pt-2 pb-6"></div>
`;

/** 单条消息分发：按 role 选择保留的 assistant-ui 模板。 */
export const chat_message_tpl = `
<% if (it.role === 'user') { %>
  <%~ include("user_msg_tpl", it) %>
<% } else { %>
  <%~ include("assistant_msg_tpl", it) %>
<% } %>
`;

// ---- 由 src/view/chat_form.ts 迁入 ----
export const chat_form_tpl = `
<div
  style="--thread-max-width:44rem;--composer-bg:color-mix(in oklab, var(--color-muted) 30%, var(--color-background));--composer-radius:1.5rem;--composer-padding:8px"
  class="px-4 pb-4 pt-2"
>
  <% if (!it.uid) { %>
    <div class="aui-thread-welcome-root mx-auto mb-6 flex w-full max-w-(--thread-max-width) flex-col items-center px-4 text-center">
      <h1 class="aui-thread-welcome-message-inner fade-in slide-in-from-bottom-1 animate-in fill-mode-both text-2xl font-semibold duration-200">
        开始新的设计
      </h1>
    </div>
  <% } %>

  <div class="mx-auto w-full max-w-(--thread-max-width)">
    <form class="aui-composer-root relative flex w-full flex-col">
      <div
        data-slot="aui_composer-shell"
        class="border-border/60 data-[dragging=true]:border-ring focus-within:border-border dark:border-muted-foreground/15 dark:focus-within:border-muted-foreground/30 flex w-full flex-col gap-2 rounded-(--composer-radius) border bg-(--composer-bg) p-(--composer-padding) shadow-[0_4px_16px_-8px_rgba(0,0,0,0.08),0_1px_2px_rgba(0,0,0,0.04)] transition-[border-color,box-shadow] focus-within:shadow-[0_6px_24px_-8px_rgba(0,0,0,0.12),0_1px_2px_rgba(0,0,0,0.05)] data-[dragging=true]:border-dashed data-[dragging=true]:bg-[color-mix(in_oklab,var(--color-accent)_50%,var(--color-background))] dark:shadow-none"
      >
        <div
          class="aui-composer-attachments flex w-full flex-row items-center gap-2 overflow-x-auto empty:hidden"
        ></div>

        <div
          class="aui-lexical-editor aui-composer-input [&_.aui-lexical-placeholder]:text-muted-foreground/80 relative max-h-32 min-h-10 w-full resize-none bg-transparent px-2.5 py-1 text-base outline-none [&_.aui-directive-chip]:inline-flex [&_.aui-directive-chip]:items-baseline [&_.aui-directive-chip]:gap-1 [&_.aui-directive-chip]:rounded-md [&_.aui-directive-chip]:bg-blue-100 [&_.aui-directive-chip]:px-1.5 [&_.aui-directive-chip]:py-0.5 [&_.aui-directive-chip]:text-[13px] [&_.aui-directive-chip]:leading-none [&_.aui-directive-chip]:font-medium [&_.aui-directive-chip]:text-blue-700 dark:[&_.aui-directive-chip]:bg-blue-900/50 dark:[&_.aui-directive-chip]:text-blue-300 [&_.aui-directive-chip-icon]:self-center [&_.aui-lexical-input]:min-h-lh [&_.aui-lexical-input]:outline-none [&_.aui-lexical-placeholder]:pointer-events-none [&_.aui-lexical-placeholder]:absolute [&_.aui-lexical-placeholder]:top-0 [&_.aui-lexical-placeholder]:right-0 [&_.aui-lexical-placeholder]:left-0 [&_.aui-lexical-placeholder]:truncate [&_.aui-lexical-placeholder]:px-2.5 [&_.aui-lexical-placeholder]:py-1"
          style="overflow-y:auto"
        >
          <div
            class="aui-lexical-input"
            contenteditable="true"
            role="textbox"
            spellcheck="true"
            style="user-select: text; white-space: pre-wrap; word-break: break-word;"
            data-lexical-editor="true"
          >
            <p dir="auto"><br /></p>
          </div>
          <div class="aui-lexical-placeholder transition-opacity duration-150">
            发送信息... ( / 插件)
          </div>
        </div>

        <div class="aui-composer-action-wrapper relative flex items-center justify-between">
          <div class="flex items-center gap-1">
            <button
              data-slot="tooltip-trigger"
              data-variant="ghost"
              data-size="icon"
              class="focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap transition-all outline-none focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 hover:text-accent-foreground aui-button-icon active:scale-90 aui-composer-add-attachment hover:bg-muted-foreground/15 dark:border-muted-foreground/15 dark:hover:bg-muted-foreground/30 size-7 rounded-full p-1 text-xs font-semibold"
              aria-label="Add Attachment"
              type="button"
              data-state="closed"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="lucide lucide-plus aui-attachment-add-icon size-4.5 stroke-[1.5px]"
                aria-hidden="true"
              >
                <path d="M5 12h14"></path>
                <path d="M12 5v14"></path>
              </svg>
              <span class="aui-sr-only sr-only">Add Attachment</span>
            </button>
          </div>

          <div class="flex items-center gap-1.5">
            <button
              data-slot="tooltip-trigger"
              data-variant="default"
              data-size="icon"
              class="focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 inline-flex shrink-0 items-center justify-center gap-2 text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 bg-primary text-primary-foreground hover:bg-primary/90 aui-button-icon p-1 active:scale-90 aui-composer-send size-7 rounded-full"
              type="button"
              aria-label="Send message"
              disabled=""
              data-state="closed"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="lucide lucide-arrow-up aui-composer-send-icon size-4.5"
                aria-hidden="true"
              >
                <path d="m5 12 7-7 7 7"></path>
                <path d="M12 19V5"></path>
              </svg>
              <span class="aui-sr-only sr-only">Send message</span>
            </button>
          </div>
        </div>
      </div>
    </form>
  </div>
</div>
`;

// ---- 由 src/view/chat_msg.ts 迁入 ----


// view/chat_msg.ts

// 用户消息模板
export const user_msg_tpl = `
<div
  data-slot="aui_user-message-root"
  data-role="user"
  class="fade-in slide-in-from-bottom-1 animate-in mx-auto grid w-full max-w-(--thread-max-width) auto-rows-auto grid-cols-[minmax(72px,1fr)_auto] content-start gap-y-2 px-2 duration-150 [&:where(>*)]:col-start-2"
  data-message-id="<%= it.messageId %>"  
>
  <div class="aui-user-message-attachments-end"></div>
  <div class="aui-user-message-content-wrapper relative col-start-2 min-w-0">
    <div class="aui-user-message-content peer bg-muted text-foreground rounded-xl px-4 py-2 wrap-break-word empty:hidden">
      <%~ it.content %> 
    </div>
    <div class="aui-user-action-bar-wrapper"></div>
  </div>
</div>
`;

// 助手消息模板
export const assistant_msg_tpl = `
<div
  data-slot="aui_assistant-message-root"
  data-role="assistant"
  class="fade-in slide-in-from-bottom-1 animate-in relative mx-auto w-full max-w-(--thread-max-width) duration-150"
  data-message-id="<%= it.messageId %>"  
>
  <div data-slot="aui_assistant-message-content" class="text-foreground px-2 leading-relaxed wrap-break-word">
    <div data-status="complete" class="aui-md">
      <%~ it.content %>  
    </div>
  </div>
  <div data-slot="aui_assistant-message-footer" class="ml-2 flex items-center -mb-7.5 min-h-7.5 pt-1.5">
    <div class="aui-assistant-action-bar-root">
      <button type="button" data-slot="message-timing-trigger">
        <%= it.duration || '' %>  
      </button>
    </div>
  </div>
</div>
`;

// ---- 由 src/view/header.ts 迁入 ----
export const header_tpl = `
<button data-slot="sheet-trigger" data-variant="ghost" data-size="icon" 
class="focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive 
aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 inline-flex items-center 
justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-all outline-none 
focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none 
[&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 
hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50 size-8 shrink-0 md:hidden" 
type="button" aria-haspopup="dialog" aria-expanded="false" data-state="closed">
<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" 
fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" 
class="lucide lucide-menu size-4" aria-hidden="true"><path d="M4 5h16"></path>
<path d="M4 12h16"></path><path d="M4 19h16"></path>
</svg>
<span class="sr-only">Toggle menu</span>
</button>
<button data-slot="tooltip-trigger" 
    data-variant="ghost" data-size="icon" 
    class="focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive 
    aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 shrink-0 items-center 
    justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-all outline-none 
    focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none 
    [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 hover:bg-accent hover:text-accent-foreground 
    dark:hover:bg-accent/50 aui-button-icon p-1 active:scale-90 hidden size-8 md:flex" data-state="closed">
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" 
    stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" 
    class="lucide lucide-panel-left size-4" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"></rect>
    <path d="M9 3v18"></path>
    </svg>
    <span class="aui-sr-only sr-only">Hide sidebar</span>
</button>

<span id="chat-header-title" class="min-w-0 truncate text-sm font-medium cursor-pointer hover:bg-accent hover:text-accent-foreground rounded px-1 py-0.5 transition-colors" title="点击修改标题">
   <%= it.title %> 
</span>

<button id="chat-header-archive-btn" data-slot="tooltip-trigger" data-variant="ghost" data-size="icon" 
class="focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive 
aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 inline-flex shrink-0 items-center 
justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-all outline-none 
focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none 
[&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 hover:bg-accent hover:text-accent-foreground 
dark:hover:bg-accent/50 aui-button-icon p-1 active:scale-90 ml-auto size-8" 
type="button" aria-label="归档对话" data-state="closed">
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" 
    stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" 
    class="lucide lucide-archive size-4" aria-hidden="true">
        <rect width="20" height="5" x="2" y="3" rx="1"></rect>
        <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"></path>
        <path d="M10 12h4"></path>
    </svg>
    <span class="aui-sr-only sr-only">归档</span>
</button>
`;

// ---- 由 src/view/slidebar.ts 迁入 ----
export const slidebar_tpl = `
<div class="aui-root aui-thread-list-root flex flex-col gap-0.5">
    <!-- 新对话按钮 -->
    <a 
        data-slot="button" 
        data-variant="ghost" 
        data-size="default" 
        class="focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 inline-flex shrink-0 items-center whitespace-nowrap transition-all outline-none focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 hover:text-accent-foreground dark:hover:bg-accent/50 py-2 has-[>svg]:px-3 aui-thread-list-new hover:bg-muted data-active:bg-muted h-8 justify-start gap-2 rounded-md px-2.5 text-sm font-normal" 
        type="button" 
        data-active="true" 
        aria-current="true"
        href="/chat"
    >
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-plus size-4" aria-hidden="true">
            <path d="M5 12h14"></path><path d="M12 5v14"></path>
        </svg>
        新对话
    </a>

    <!-- 动态分组循环 -->
    <% it.groups.forEach(function(group){ %>
    <div class="aui-thread-list-group-label text-muted-foreground px-2.5 pt-3 pb-1 text-xs font-medium">
        <%= group.label %>
    </div>

    <% group.sessions.forEach(function(session){ %>
    <a class="aui-thread-list-item group hover:bg-muted focus-visible:bg-muted data-active:bg-muted relative flex h-8 items-center rounded-md transition-colors focus-visible:outline-none" 
        href="/chat?uid=<%= session.id %>"
        <%= session.id === it.currentUid ? 'data-active="true"' : '' %>
    >
        <button 
            class="aui-thread-list-item-trigger flex h-full min-w-0 flex-1 items-center px-2.5 text-start text-sm group-hover:pe-9 group-has-data-[state=open]:pe-9 group-data-active:pe-9" 
            type="button"
        >
            <span class="aui-thread-list-item-title min-w-0 flex-1 truncate">
                <%= session.title %>
            </span>
        </button>
        <button  
            class="focus-visible:border-ring focus-visible:ring-ring/50 
            aria-invalid:border-destructive aria-invalid:ring-destructive/20 
            dark:aria-invalid:ring-destructive/40 inline-flex shrink-0 items-center 
            justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-all 
            outline-none focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-50 
            [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 hover:bg-accent 
            hover:text-accent-foreground dark:hover:bg-accent/50 aui-thread-list-item-more data-[state=open]:bg-accent 
            absolute end-1.5 top-1/2 size-6 -translate-y-1/2 p-0 opacity-0 group-hover:opacity-100 
            group-data-active:opacity-100 data-[state=open]:opacity-100" 
            type="button" 
        >
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-ellipsis size-3.5" aria-hidden="true">
                <circle cx="12" cy="12" r="1"></circle>
                <circle cx="19" cy="12" r="1"></circle>
                <circle cx="5" cy="12" r="1"></circle>
            </svg>
            <span class="sr-only">More options</span>
        </button>
    </a>
    <% }) %>
    <% }) %>

    <!-- 加载更多按钮 -->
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
