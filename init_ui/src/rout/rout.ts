// 修改后的 rout_init
import type { PagesRouterInfo } from "@funxdata/pages/routetype";
import { get_router_info } from "../apis/route.ts";

// 子包的路由脚本需要配套样式；基础样式由 defaults.ts 统一加载。
// pages 的 Route.loadLinks 会在进入路由前插入，离开路由时移除。
const ROUTE_LINKS: Array<[string, string[]]> = [
  // 对话页：funxchat 负责聊天布局，funxmark 提供 AI 回复的 Markdown 排版（.markdown-body）
  ["/chat_ui/", ["/stylesheet/funxchat.css", "/stylesheet/funxmark.css"]],
];

export const rout_init = async () => {
  // deno-lint-ignore no-explicit-any
  const GlobalPagesRoute = (globalThis as any)["GlobalPagesRouter"] as PagesRouterInfo;
  // 直接得到 Route[]，无需再取 .data
  const routerData = await get_router_info();
  console.log('Router data from DB:', routerData);

  if (!Array.isArray(routerData)) {
    console.error('routerData is not an array');
    return;
  }

  for (let i = 0; i < routerData.length; i++) {
    // deno-lint-ignore no-explicit-any
    const item:any = routerData[i];
    if (!item.child) continue;
    for (let j = 0; j < item.child.length; j++) {
      const child = item.child[j];
      const rout = GlobalPagesRoute.on(child.path, child.title);
      if (child.url && rout) {
        rout.loadjs = child.url;
        const links = ROUTE_LINKS.find(([prefix]) => child.url.startsWith(prefix))?.[1];
        if (links) rout.loadLinks = links;
      }
    }
  }
};