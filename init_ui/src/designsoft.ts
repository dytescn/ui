import { registerTemplates } from "./templates.ts"
import { setting_tpl } from "@funxdata/template/uitpl"
import { tpl_vg_tabs } from "@funxdata/template/uicomps"
import { design_init } from "./rout/design.ts"
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

const app_node = document.getElementById("app") as HTMLElement;
registerTemplates(TplToHtml);
const tabsHtml = TplToHtml.renderString(tpl_vg_tabs, {
  id: "setting_tab",
  className: "mb-8",
  items: [{
    key: "designsoft",
    title: "设计软件",
    href: "#",
    active: true
  }]
});
app_node.innerHTML = TplToHtml.renderString(setting_tpl, {
  title: "设置",
  slots: {
    body: {
      html: `<section class="tpl-page-section">${tabsHtml}<div id="setting_content"></div></section>`,
    },
  },
});

await design_init();
