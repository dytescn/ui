import { setting_tpl } from "./templates.ts";
import { info_init } from "./route/info.ts";
import { registerTemplates } from "./templates.ts";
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

app_node.innerHTML = await TplToHtml.renderString(setting_tpl, {
  title: "设置",
  tabs: categories.map((category) => ({
    key: category.key,
    title: category.title,
    href: `?categories=${category.key}`,
    active: category.key === initialCategory,
  })),
});

await info_init(categories);
