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

  const footerHtml = `
    <div id="all-setting-info" class="row rowcolumn align-center h-auto mb-20 gap-16" data-toggle="hide">
      <buttom id="design-soft-info" class="vg-avatar-bg avatar-size-lg border-radius-max cursor-pointer"></buttom>
    </div>`;

  const aside_node = document.getElementById("asides") as HTMLElement;
  aside_node.innerHTML = await TplToHtml.renderString(asides_tpl, {
    brand: "Piksel",
    logo: "https://uicdn.funxdata.com/assets/logo_piksel.png",
    home: "/",
    items,
    slots: {
      footer: { html: footerHtml },
    },
  });
};
