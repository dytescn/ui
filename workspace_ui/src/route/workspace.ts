// src/route/workspace.ts
import { workspace_tpl } from "../templates.ts";
import { getProjectByUuid } from "../apis/projects.ts";
import { workspace_list } from "./workspace_list.ts";
import { registerTemplates } from "../templates.ts";
import {
  tpl_page_error,
  tpl_page_loading,
} from "@funxdata/template/uicomps";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

export const workspace_init = async (puid: string, active: string = "list") => {
  const workspace_node = document.getElementById("app") as HTMLElement;
  if (!workspace_node) return;

  // 确保 active 合法
  if (active !== "list" && active !== "setting") {
    active = "list";
  }

  workspace_node.innerHTML = await TplToHtml.renderString(tpl_page_loading, {
    title: "加载中…",
  });

  registerTemplates(TplToHtml);

  try {
    const project = await getProjectByUuid(puid);
    if (!project) {
      workspace_node.innerHTML = await TplToHtml.renderString(tpl_page_error, {
        title: "项目不存在或已删除",
      });
      return;
    }

    // 渲染模板，传递 active 和 project
    const html = await TplToHtml.renderString(workspace_tpl, {
      active,
      project,
    });
    workspace_node.innerHTML = html;
  } catch (error) {
    console.error("获取项目失败:", error);
    workspace_node.innerHTML = await TplToHtml.renderString(tpl_page_error, {
      title: "加载项目失败",
      description: "请稍后重试",
    });
  }
  // 仅文件页渲染设计文件列表与绑定操作，设置页由 setting_init 接管内容区。
  if (active === "list") {
    await workspace_list(puid);
  }
};