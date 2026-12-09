import { setting_tpl } from "./templates.ts"
import { design_init } from "./rout/design.ts"
import { registerTemplates } from "./templates.ts"
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

const app_node =document.getElementById("app") as HTMLElement;
registerTemplates(TplToHtml);
app_node.innerHTML = TplToHtml.renderString(setting_tpl, {});

await design_init();
