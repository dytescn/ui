// src/route/app.ts
import { registerTemplates } from "../templates.ts";
import { tpl_device_app as app_tpl } from "@funxdata/template/uicomps";
import { DEVICE_TYPE_OPTIONS } from "../apis/device.ts";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

/** 绑定顶部工具栏：分类切换、搜索框。 */
const bind_toolbar = () => {
  const tabs = document.getElementById("device-type-tabs");
  if (tabs) {
    tabs.addEventListener("click", (event) => {
      const target = event.target as HTMLElement | null;
      const btn = target?.closest<HTMLButtonElement>("[data-type]");
      if (!btn) return;
      const deviceType = btn.dataset.type || "";
      tabs.querySelectorAll<HTMLButtonElement>("[data-type]").forEach((node) => {
        node.classList.toggle("btn-type-brand", node === btn);
      });
      globalThis.dispatchEvent(
        new CustomEvent("device-filter-change", {
          detail: { device_type: deviceType },
        }),
      );
    });
  }

  const search = document.getElementById("device-search") as HTMLInputElement | null;
  if (search) {
    let timer: number | undefined;
    search.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        globalThis.dispatchEvent(
          new CustomEvent("device-filter-change", {
            detail: { keyword: search.value },
          }),
        );
      }, 300);
    });
  }
};

export const app_init = () => {
  const app_node = document.getElementById("app") as HTMLElement | null;
  if (!app_node) return;
  registerTemplates(TplToHtml);
  app_node.innerHTML = TplToHtml.renderString(app_tpl, {
    title: "设备",
    search: { id: "device-search", placeholder: "搜索设备名称 / IP / 型号 / 品牌 / 序列号" },
    addAction: { key: "device_add", icon: "icon-plus", title: "添加设备", size: "md" },
    types: [{ value: "", label: "全部" }, ...DEVICE_TYPE_OPTIONS],
    activeType: "",
  });
  bind_toolbar();
};
