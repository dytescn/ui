// src/route/tags.ts
import { tags_tpl } from "../templates.ts";
import { getMaterialTypeList } from "../apis/type.ts";
import { tpl_page_error } from "@funxdata/template/uicomps";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

export const material_tags = async () => {
  const container = document.getElementById("tags-list");
  if (!container) return;

  try {
    const typeslist = await getMaterialTypeList();
    const items = [{ label: "全部类型", value: "" }];
    if (Array.isArray(typeslist)) {
      for (const type of typeslist) {
        items.push({ label: type.type_name, value: type.uuid });
      }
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
        const typeId = item.dataset.value || "";
        if (selectName) selectName.textContent = typeId ? item.textContent : "全部类型";
        globalThis.dispatchEvent(new CustomEvent("material-type-change", { detail: typeId || null }));
        dropdown.classList.add("hide");
      });
    });
  } catch (error) {
    console.error("加载素材类型失败:", error);
    container.innerHTML = await TplToHtml.renderString(tpl_page_error, {
      title: "类型加载失败",
      description: "请刷新重试",
    });
  }
};
