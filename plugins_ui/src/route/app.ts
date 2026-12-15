import { app_tpl } from "../templates.ts";
import { registerTemplates } from "../templates.ts";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

/** 绑定顶部工具栏：插件 / 软件 切换、搜索框。 */
const bind_toolbar = () => {
  const tabs = document.getElementById("kind-tabs");
  if (tabs) {
    const buttons = Array.from(
      tabs.querySelectorAll<HTMLButtonElement>("[data-kind]"),
    );
    for (const btn of buttons) {
      btn.addEventListener("click", () => {
        const kind = btn.dataset.kind || "plugins";
        for (const b of buttons) {
          b.classList.toggle("btn-type-brand", b === btn);
        }
        globalThis.dispatchEvent(
          new CustomEvent("plugin-filter-change", { detail: { kind } }),
        );
      });
    }
  }
  const search = document.getElementById("plugin-search") as HTMLInputElement | null;
  search?.addEventListener("input", () => {
    globalThis.dispatchEvent(
      new CustomEvent("plugin-filter-change", {
        detail: { keyword: search.value },
      }),
    );
  });
};

export const app_init = () => {
  const app_node = document.getElementById("app") as HTMLElement;
  if (!app_node) {
    return;
  }
  registerTemplates(TplToHtml);
  app_node.innerHTML = TplToHtml.renderString(app_tpl, {
    title: "设计工具",
  });
  bind_toolbar();

  // 支持从对话引导跳转带入搜索词：/plugins?q=关键词
  try {
    const q = new URLSearchParams(globalThis.location.search).get("q");
    const search = document.getElementById("plugin-search") as HTMLInputElement | null;
    if (q && search) {
      search.value = q;
      globalThis.dispatchEvent(
        new CustomEvent("plugin-filter-change", { detail: { keyword: q } }),
      );
    }
  } catch {
    // 忽略 URL 解析失败
  }
};
