import type { PagesRouterInfo } from "@funxdata/pages/routetype";
import { aside_init } from "./rout/aside.ts";
import { rout_init } from "./rout/rout.ts";
import { init_design_soft } from "./rout/design_choose.ts";
import { load_default_assets } from "./defaults.ts";
import { sync_system_info } from "./sysinfo_init.ts";

/** 初始化失败时在 #app 显示可见错误，避免整页白屏。 */
function show_fatal(message: string, error?: unknown): void {
  console.error(message, error);
  const app = document.getElementById("app");
  if (app) {
    app.textContent = message;
  }
}

try {
  await load_default_assets();
} catch (error) {
  show_fatal("初始化失败：无法加载 pages 资源", error);
  throw error;
}

// deno-lint-ignore no-explicit-any
const GlobalPagesRoute = (globalThis as any)["GlobalPagesRouter"] as
  | PagesRouterInfo
  | undefined;

if (!GlobalPagesRoute) {
  show_fatal("初始化失败：路由脚本加载失败，请重启应用");
  throw new Error("GlobalPagesRouter 未加载");
}

try {
  await rout_init();
  await aside_init();
  await init_design_soft();
  // 采集平台 / 语言 / 时区写入 setting.system_info（失败不影响启动）。
  await sync_system_info();

  // 获取当前路径（不包含查询参数）
  const currentPath = globalThis.location.pathname;
  const search = globalThis.location.search;

  if (currentPath === "/" || currentPath === "") {
    // 根路径默认跳转到聊天页
    GlobalPagesRoute.replace("/chat" + search);
  } else {
    // 非根路径，直接触发当前路径的路由渲染（确保刷新/直接访问不会白屏）
    GlobalPagesRoute.replace(currentPath + search);
  }
} catch (error) {
  show_fatal("初始化失败，请重启应用或查看日志", error);
  throw error;
}
