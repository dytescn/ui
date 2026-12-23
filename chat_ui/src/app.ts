import { app_init } from "./rout/app.ts";
import { init_slidebar } from "./rout/slidebar.ts";
import { header_init } from "./rout/header.ts";
import { chat_msg_init } from "./rout/chat_msg.ts";
import { chat_form_init } from "./rout/chat_form.ts";
import {
  get_current_chat_uid,
  init_session_navigation,
} from "./rout/session.ts";

// 基础样式由 index.html 引入（/stylesheet/funxui.css、/icons/ic.css）；
// /stylesheet/funxchat.css 由 /chat 路由的 loadLinks 加载。

const uid = new URLSearchParams(globalThis.location.search).get("uid") || "";

// 先渲染页面壳，再分别初始化侧栏、顶栏、消息与输入区（互不阻塞）。
app_init(uid);

void init_slidebar(uid).catch((err) =>
  console.error("[chat] 会话列表初始化失败:", err)
);
void header_init(uid).catch((err) =>
  console.error("[chat] 顶栏初始化失败:", err)
);
init_session_navigation();

// 加载完会话消息后再初始化输入区，保证 autoSend 在历史消息渲染后发送。
void chat_msg_init(uid)
  .catch((err) => console.error("[chat] 消息初始化失败:", err))
  .finally(() => {
    try {
      // 初始化期间用户可能已经切换会话，使用当前路由上的 uid。
      chat_form_init(get_current_chat_uid() || uid);
    } catch (err) {
      console.error("[chat] 输入区初始化失败:", err);
    }
  });
