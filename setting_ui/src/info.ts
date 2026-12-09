import { setting_tpl } from "./templates.ts";
import { info_init } from "./route/info.ts";
import { registerTemplates } from "./templates.ts";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

const app_node = document.getElementById("app") as HTMLElement;
registerTemplates(TplToHtml);
app_node.innerHTML = await TplToHtml.renderString(setting_tpl, {
  title: "设置",
});

await info_init();
