/// init 默认加载 pages 与 stylesheet 产出的资源。
/// 资源清单集中在这里，app.ts 只调用 load_default_assets()。
import type { PagesRouterInfo } from "@funxdata/pages/routetype";

export const DEFAULT_SCRIPTS = [
  "/pages/browser.js",
  "/pages/router.js",
] as const;

export const DEFAULT_STYLES = [
  "/stylesheet/funxui.css",
  "/icons/ic.css",
] as const;

function load_script(src: string, callback?: () => void): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      callback?.();
      resolve();
      return;
    }

    const script = document.createElement("script");
    script.type = "module";
    script.src = src;
    script.onload = () => {
      callback?.();
      resolve();
    };
    script.onerror = () => reject(new Error(`JS 加载失败: ${src}`));
    document.head.appendChild(script);
  });
}

/// 先按顺序加载 pages JS，再用 router.loadLink 确保基础样式可用。
/// index.html / app.html 已引入相同样式时 loadLink 会复用现有 <link>，不会重复插入。
/// JS 失败会向上抛出；CSS 失败只记录日志，不阻断初始化。
export async function load_default_assets(): Promise<void> {
  for (const src of DEFAULT_SCRIPTS) {
    await load_script(src);
  }

  // deno-lint-ignore no-explicit-any
  const router = (globalThis as any)["GlobalPagesRouter"] as PagesRouterInfo | undefined;
  if (!router) {
    throw new Error("pages 路由脚本未执行（GlobalPagesRouter 不存在）");
  }
  await Promise.all(
    DEFAULT_STYLES.map((href) =>
      router.loadLink(href).catch((error) => {
        console.error(error);
      })
    ),
  );
}
