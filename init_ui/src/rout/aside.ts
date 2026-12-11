import { asides_tpl } from "../templates.ts";
import { get_asides_info } from "../apis/route.ts";
import { registerTemplates } from "../templates.ts";
import type { Tpl } from "@funxdata/pages/tplstype";

export const aside_init = async () => {
  // deno-lint-ignore no-explicit-any
  const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;
  registerTemplates(TplToHtml);

  const asides_info = await get_asides_info();
  const items = asides_info.map((row) => {
    const item = row as unknown as { path?: string; icon?: string; title?: string };
    return { href: item.path || "", icon: item.icon || "", title: item.title || "" };
  });

  const extraHtml = `
    <div id="all-setting-info" class="flex items-center justify-between gap-2"
         style="border-top:1px solid var(--border-color-100); padding-top:.75rem; margin:0;"
         data-toggle="hide">
      <buttom id="design-soft-info" class="vg-avatar-bg avatar-size-lg border-radius-max cursor-pointer"></buttom>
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
};
