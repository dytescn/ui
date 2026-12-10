import { tags_tpl } from "../templates.ts";
import { getCategories } from "../apis/plugin_categories.ts";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

export const plugins_tags = async () => {
  const container = document.getElementById("tags-list");
  if (!container) return;

  try {
    const categories = await getCategories();
    const items = [{ label: "全部类型", value: "" }];
    for (const category of categories) {
      items.push({ label: category.type_name || "未分类", value: category.type_name || "未分类" });
    }

    container.innerHTML = await TplToHtml.renderString(tags_tpl, {
      trigger: "全部类型",
      items,
    });

    const dropdown = container.querySelector(".vg-dropdown-content") as HTMLElement | null;
    const titleBtn = container.querySelector(".vg-dropdown-title button") as HTMLButtonElement | null;
    const selectName = container.querySelector(".vg-dropdown-title .names") as HTMLElement | null;

    titleBtn?.addEventListener("click", () => {
      dropdown?.classList.toggle("hide");
    });

    dropdown?.querySelectorAll<HTMLElement>(".vg-dropdown-li").forEach((item) => {
      item.addEventListener("click", () => {
        const type = item.dataset.value || "";
        if (selectName) selectName.textContent = type || "全部类型";
        globalThis.dispatchEvent(new CustomEvent("plugin-type-change", { detail: type }));
        dropdown.classList.add("hide");
      });
    });
  } catch (error) {
    console.error("获取插件分类失败:", error);
  }
};
