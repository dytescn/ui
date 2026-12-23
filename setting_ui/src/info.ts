import { registerTemplates } from "./templates.ts";
import { setting_tpl } from "@funxdata/template/uitpl";
import { tpl_vg_tabs } from "@funxdata/template/uicomps";
import { info_init } from "./route/info.ts";
import { getCategories } from "./apis/setting.ts";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

const app_node = document.getElementById("app") as HTMLElement;
registerTemplates(TplToHtml);

const categories = await getCategories().catch((error) => {
  console.error("[info] 加载分类失败:", error);
  return [];
});
const urlCat = new URLSearchParams(location.search).get("categories");
const initialCategory = urlCat &&
    categories.some((category) => category.key === urlCat)
  ? urlCat
  : categories[0]?.key ?? "";

const tabsHtml = TplToHtml.renderString(tpl_vg_tabs, {
  id: "setting_tab",
  className: "mb-8",
  items: categories.map((category) => ({
    key: category.key,
    title: category.title,
    href: `?categories=${category.key}`,
    active: category.key === initialCategory,
  })),
});

app_node.innerHTML = await TplToHtml.renderString(setting_tpl, {
  title: "设置",
  slots: {
    body: {
      html: `<section class="tpl-page-section">${tabsHtml}<div id="setting_content"></div></section>`,
    },
  },
});

await info_init(categories);
