import { app_init } from "./rout/app.ts";
import { init_slidebar } from "./rout/slidebar.ts";
import { header_init } from "./rout/header.ts";
import { chat_msg_init } from "./rout/chat_msg.ts";
import { chat_form_init } from "./rout/chat_form.ts";

// 基础样式由 index.html 引入（/stylesheet/funxui.css、/icons/ic.css）；
// /stylesheet/funxchat.css 由 /chat 路由的 loadLinks 加载。

const uid = new URLSearchParams(globalThis.location.search).get('uid') || '';

app_init(uid);
init_slidebar(uid);
header_init(uid);
// 加载完会话消息后再初始化输入区，保证 autoSend 在历史消息渲染后发送。
void chat_msg_init(uid)
  .catch((err) => console.error("[chat] 消息初始化失败:", err))
  .finally(() => chat_form_init(uid));
