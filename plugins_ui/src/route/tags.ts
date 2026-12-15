import { tags_tpl } from "../templates.ts";
import {
  format_catalog_date,
  loadMergedPlugins,
  type_label,
} from "../apis/plugin_catalog.ts";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

export const plugins_tags = async () => {
  const container = document.getElementById("tags-list");
  if (!container) return;

  try {
    const { plugins, catalogUpdatedAt } = await loadMergedPlugins();

    // 顶部提示：插件清单来源与更新时间
    const metaEl = document.getElementById("catalog-meta");
    if (metaEl) {
      metaEl.textContent = catalogUpdatedAt
        ? `插件清单更新于 ${
          format_catalog_date(catalogUpdatedAt) ?? catalogUpdatedAt
        } · 每天自动更新`
        : "";
    }

    const counts = new Map<string, number>();
    for (const plugin of plugins) {
      const type = plugin.plugins_type?.trim() || "未分类";
      counts.set(type, (counts.get(type) ?? 0) + 1);
    }
    const items = [{ label: "全部类型", value: "" }];
    for (const [type, count] of counts) {
      const label = type === "未分类" ? "未分类" : type_label(type);
      items.push({ label: `${label} (${count})`, value: type });
    }

    container.innerHTML = await TplToHtml.renderString(tags_tpl, {
      trigger: "全部类型",
      items,
    });

    const dropdown = container.querySelector(".vg-dropdown-content") as HTMLElement | null;
    const titleBtn = container.querySelector(".vg-dropdown-title") as HTMLButtonElement | null;
    const selectName = container.querySelector(".vg-dropdown-title .names") as HTMLElement | null;

    titleBtn?.addEventListener("click", () => {
      dropdown?.classList.toggle("hide");
    });

    dropdown?.querySelectorAll<HTMLElement>(".vg-dropdown-li").forEach((item) => {
      item.addEventListener("click", () => {
        const type = item.dataset.value || "";
        if (selectName) {
          const label = items.find((it) => it.value === type)?.label ??
            "全部类型";
          selectName.textContent = label;
        }
        globalThis.dispatchEvent(new CustomEvent("plugin-type-change", { detail: type }));
        dropdown.classList.add("hide");
      });
    });
  } catch (error) {
    console.error("获取插件分类失败:", error);
  }
};
