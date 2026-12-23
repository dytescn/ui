// src/route/workspace.ts
import { getProjectByUuid } from "../apis/projects.ts";
import { workspace_list } from "./workspace_list.ts";
import { registerTemplates } from "../templates.ts";
import { workspace_tpl } from "@funxdata/template/uitpl";
import {
  tpl_action,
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

    const addFileActionHtml = await TplToHtml.renderString(tpl_action, {
      key: "design_file_add",
      icon: "icon-plus",
      title: "添加文件",
      size: "md",
    });

    // 渲染 template 的 workspace_tpl，业务区块通过 slots 注入
    const html = await TplToHtml.renderString(workspace_tpl, {
      title: project.name,
      project,
      activeTab: active,
      tabs: [
        {
          key: "files",
          title: "文件",
          href: `/workspace?puid=${puid}`,
          active: active === "list",
        },
        {
          key: "setting",
          title: "设置",
          href: `/workspace/setting?puid=${puid}`,
          active: active === "setting",
        },
      ],
      slots: {
        toolbarRight: { html: addFileActionHtml },
        body: {
          html: `
  <style>
    .workspace-design-card{cursor:pointer;}
    .workspace-design-card .tpl-card-fileicon{position:absolute;left:.5rem;top:.5rem;z-index:2;width:2rem;height:2rem;padding:.25rem;border-radius:.5rem;background:rgba(255,255,255,.94);box-shadow:0 2px 6px rgba(0,0,0,.14);}
    .workspace-design-card .tpl-card-fileicon svg{width:100%;height:100%;display:block;}
    .workspace-card-menu{position:absolute;right:0;top:2.1rem;min-width:7rem;padding:.25rem;background:#fff;border:1px solid #e5e7eb;border-radius:.5rem;box-shadow:0 6px 18px rgba(0,0,0,.12);z-index:3;}
    .workspace-card-menu[hidden]{display:none;}
    .workspace-card-menu button{display:block;width:100%;padding:.375rem .625rem;border:0;border-radius:.375rem;background:transparent;font-size:.8125rem;text-align:left;cursor:pointer;}
    .workspace-card-menu button:hover{background:#f3f4f6;}
    .workspace-card-menu button[data-action="deleteFile"]{color:#dc2626;}
  </style>
  <section class="tpl-page-section" id="project_content">
    <div id="design-files" class="tpl-grid overflow-y set-scrollbar"></div>
  </section>
  <div id="workspace_versions_root"></div>`,
        },
      },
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
