import { tpl_app_aside as asides_tpl } from "@funxdata/template/uicomps";
import { get_asides_info } from "../apis/route.ts";
import { getAppInfo } from "../apis/setting.ts";
import { registerTemplates } from "../templates.ts";
import type { Tpl } from "@funxdata/pages/tplstype";

const escapeHtml = (text: string): string =>
  text.replace(
    /[&<>"']/g,
    (ch) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[ch] as string,
  );

let activeObserver: MutationObserver | null = null;
let activePopHandler: (() => void) | null = null;

const THEME_STORAGE_KEY = "theme";

/** 侧栏导航高亮：精确匹配路由，/workspace 归到“项目”下。 */
const isAsideActive = (href: string, pathname: string): boolean => {
  const clean = (p: string) => p.replace(/\/+$/, "") || "/";
  const current = clean(pathname);
  const target = clean(href);
  if (target === current) return true;
  if (
    target === "/project" &&
    (current === "/workspace" || current.startsWith("/workspace/"))
  ) {
    return true;
  }
  return target !== "/" && current.startsWith(target + "/");
};

export const aside_init = async () => {
  // deno-lint-ignore no-explicit-any
  const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;
  registerTemplates(TplToHtml);

  const [asides_info, app_info] = await Promise.all([
    get_asides_info(),
    getAppInfo(),
  ]);
  const items = asides_info.map((row) => {
    const item = row as unknown as { path?: string; icon?: string; title?: string };
    const href = item.path || "";
    return {
      href,
      icon: item.icon || "",
      title: item.title || "",
      active: isAsideActive(href, globalThis.location.pathname),
    };
  });

  // 左下角设计软件图标旁显示应用作者（来自当前目录 dytes.json 的 author）。
  const author = (app_info?.author || app_info?.name || "").trim();
  const authorHtml = author
    ? `<span id="app-author" class="tpl-aside-item-title font-size-14 text-muted-foreground" title="${escapeHtml(author)}">${escapeHtml(author)}</span>`
    : "";
  const extraHtml = `
    <div id="theme-mode-row" class="flex items-center justify-between gap-2 mb-24">
      <i id="theme-mode-icon" class="vg-icon icon-sun font-size-20 tpl-aside-item-title" aria-hidden="true"></i>
      <button id="theme-mode-switch" class="vg-switch" type="button" role="switch"
              aria-checked="false" aria-label="暗色样式" title="切换到暗色样式">
        <span class="vg-switch-core"></span>
      </button>
    </div>
    <div id="all-setting-info" class="flex items-center justify-between gap-1"
         data-toggle="hide">
      <div class="flex items-center gap-1 min-w-0">
        <buttom id="design-soft-info" class="vg-avatar-bg avatar-size-sm border-radius-max cursor-pointer"></buttom>
        ${authorHtml}
      </div>
      <button id="aside-collapse" class="vg-btn btn-icons btn-size-sm aside-collapse-btn"
              type="button" title="收起侧栏" aria-label="收起侧栏">
        <i class="vg-icon icon-layout-left" aria-hidden="true"></i>
      </button>
    </div>`;

  const aside_node = document.getElementById("asides") as HTMLElement;
  aside_node.innerHTML = await TplToHtml.renderString(asides_tpl, {
    brand: "Piksel",
    logo: "https://uicdn.funxdata.com/assets/logo_piksel.png",
    home: "/",
    items,
    slots: {
      extra: { html: extraHtml },
    },
  });

  // 顶部 logo 只作展示，点击不跳转页面。
  aside_node
    .querySelectorAll<HTMLAnchorElement>(".tpl-aside-logo a")
    .forEach((link) => {
      link.removeAttribute("href");
      link.addEventListener("click", (event) => event.preventDefault());
    });

  const syncActive = () => {
    aside_node.querySelectorAll<HTMLAnchorElement>(".tpl-aside-item").forEach((link) => {
      const href = link.getAttribute("href") || "/";
      const active = isAsideActive(href, globalThis.location.pathname);
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  };

  syncActive();

  if (activeObserver) activeObserver.disconnect();
  if (activePopHandler) globalThis.removeEventListener("popstate", activePopHandler);
  activePopHandler = () => syncActive();
  globalThis.addEventListener("popstate", activePopHandler);
  const appNode = document.getElementById("app");
  if (appNode) {
    activeObserver = new MutationObserver(() => syncActive());
    activeObserver.observe(appNode, { childList: true, subtree: true });
  }

  const aside = aside_node.querySelector(".tpl-app-aside") as HTMLElement | null;
  const collapseBtn = aside_node.querySelector("#aside-collapse") as HTMLButtonElement | null;
  if (!aside || !collapseBtn) return;

  const storageKey = "piksel.aside.collapsed";
  const setCollapsed = (collapsed: boolean) => {
    aside.classList.toggle("is-collapsed", collapsed);
    collapseBtn.title = collapsed ? "展开侧栏" : "收起侧栏";
    collapseBtn.setAttribute("aria-label", collapseBtn.title);
    const icon = collapseBtn.querySelector("i");
    if (icon) {
      icon.className = `vg-icon ${collapsed ? "icon-layout-right" : "icon-layout-left"}`;
    }
    try {
      localStorage.setItem(storageKey, collapsed ? "1" : "0");
    } catch {
      // 忽略隐私模式下的存储失败
    }
  };

  let collapsed = false;
  try {
    collapsed = localStorage.getItem(storageKey) === "1";
  } catch {
    collapsed = false;
  }
  setCollapsed(collapsed);

  collapseBtn.addEventListener("click", () => {
    setCollapsed(!aside.classList.contains("is-collapsed"));
  });

  // 正常样式 / 暗色样式切换：放在用户信息上方，switch 控件 + 太阳/月亮状态图标。
  const modeSwitch = aside_node.querySelector("#theme-mode-switch") as HTMLButtonElement | null;
  const modeIcon = aside_node.querySelector("#theme-mode-icon") as HTMLElement | null;
  if (!modeSwitch) return;

  const applyTheme = (dark: boolean) => {
    const root = document.documentElement;
    root.classList.toggle("dark", dark);
    root.classList.toggle("light", !dark);
    document.body.classList.toggle("dark", dark);
    document.body.classList.toggle("light", !dark);
    modeSwitch.classList.toggle("on", dark);
    modeSwitch.setAttribute("aria-checked", dark ? "true" : "false");
    const actionTitle = dark ? "切换到正常样式" : "切换到暗色样式";
    modeSwitch.title = actionTitle;
    if (modeIcon) {
      modeIcon.className = `vg-icon ${dark ? "icon-moon" : "icon-sun"} font-size-20 tpl-aside-item-title`;
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, dark ? "dark" : "light");
    } catch {
      // 忽略隐私模式下的存储失败
    }
  };

  modeSwitch.addEventListener("click", () => {
    applyTheme(!document.documentElement.classList.contains("dark"));
  });

  let dark = false;
  try {
    dark = localStorage.getItem(THEME_STORAGE_KEY) === "dark";
  } catch {
    dark = false;
  }
  applyTheme(dark);
};
