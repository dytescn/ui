// src/route/setting.ts
import { DEFAULT_COVER } from "@funxdata/template/uicomps";
import { getProjectByUuid, updateProject, softDeleteProject } from "../apis/projects.ts";
import { navigate } from "../utils/nav.ts";
import {
  openDialog,
  tpl_page_error,
  tpl_setting_list,
} from "@funxdata/template/uicomps";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

export const setting_init = async (puid: string) => {
  const container = document.getElementById("project_content");
  if (!container) return;

  try {
    const project = await getProjectByUuid(puid);
    if (!project) {
      container.innerHTML = await TplToHtml.renderString(tpl_page_error, {
        title: "项目不存在或已删除",
      });
      return;
    }

    // 渲染设置列表（复用 template 的 tpl_setting_list）
    container.innerHTML = await TplToHtml.renderString(tpl_setting_list, {
      items: [
        {
          key: "setup_name",
          title: "项目名称",
          value: project.name,
          button: { key: "setup_name_edit", id: "setup_name_edit", title: "编辑名称", size: "md" },
        },
        {
          key: "setup_avator",
          title: "项目封面",
          description: "支持 2M 以内的 JPG PNG 图片格式",
          avatar: project.cover || DEFAULT_COVER,
          accept: ".jpeg,.jpg,.png",
          button: { key: "avator_edit", id: "avator_edit", title: "上传封面", size: "md" },
        },
        {
          key: "setup_description",
          title: "项目简介",
          value: project.description || "暂无填写项目简介",
          button: { key: "description_edit", id: "description_edit", title: "编辑信息", size: "md" },
        },
        {
          key: "setup_filing",
          title: "项目归档",
          description: "注：项目未完成前，请不要归档！",
          button: { key: "filing_btn", id: "filing_btn", title: "归档项目", size: "md" },
        },
        {
          key: "setup_del",
          title: "删除项目",
          description: "删除项目后，项目文件将永久删除，所有成员将无法访问项目文件。",
          button: { key: "del_btn", id: "del_btn", title: "删除项目", size: "md", variant: "error" },
        },
      ],
    });

    // 填充封面
    const avatarImg = container.querySelector(
      '[data-key="setup_avator"] .tpl-setting-avatar',
    ) as HTMLElement;
    if (avatarImg && project.cover) {
      avatarImg.style.backgroundImage = `url('${project.cover}')`;
    }

    // 绑定按钮事件
    bindSettingEvents(project);
  } catch (error) {
    console.error("加载设置页失败:", error);
    container.innerHTML = await TplToHtml.renderString(tpl_page_error, {
      title: "加载失败",
      description: "请刷新重试",
    });
  }
};

function bindSettingEvents(project: any) {
  const container = document.getElementById("project_content");
  if (!container) return;

  // 编辑名称
  container.querySelector("#setup_name_edit")?.addEventListener("click", () => {
    openInputDialog({
      title: "编辑项目名称",
      placeholder: "请输入新的项目名称",
      defaultValue: project.name,
      onConfirm: async (value) => {
        await updateProject(project.id, { name: value });
        const nameText = container.querySelector(
          '[data-key="setup_name"] [data-role="value"]',
        );
        if (nameText) nameText.textContent = value;
        project.name = value;
      },
    });
  });

  // 编辑简介
  container.querySelector("#description_edit")?.addEventListener("click", () => {
    openInputDialog({
      title: "编辑项目简介",
      placeholder: "请输入新的项目简介",
      defaultValue: project.description || "",
      onConfirm: async (value) => {
        await updateProject(project.id, { description: value });
        const descText = container.querySelector(
          '[data-key="setup_description"] [data-role="value"]',
        );
        if (descText) descText.textContent = value || "暂无填写项目简介";
        project.description = value;
      },
    });
  });

  // 上传封面
  const editCoverBtn = container.querySelector("#avator_edit");
  const coverInput = container.querySelector(
    '[data-key="setup_avator"] .tpl-setting-file',
  ) as HTMLInputElement;
  editCoverBtn?.addEventListener("click", () => coverInput?.click());
  coverInput?.addEventListener("change", () => {
    const file = coverInput.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      const base64 = e.target?.result as string;
      await updateProject(project.id, { cover: base64 });
      const avatarImg = container.querySelector(
        '[data-key="setup_avator"] .tpl-setting-avatar',
      ) as HTMLElement;
      if (avatarImg) avatarImg.style.backgroundImage = `url('${base64}')`;
      project.cover = base64;
    };
    reader.readAsDataURL(file);
  });

  // 归档项目
  container.querySelector("#filing_btn")?.addEventListener("click", () => {
    openConfirmDialog({
      message: "确定要归档该项目吗？",
      onConfirm: async () => {
        await updateProject(project.id, { is_archived: true });
        navigate("/project");
      },
    });
  });

  // 删除项目
  container.querySelector("#del_btn")?.addEventListener("click", () => {
    openConfirmDialog({
      message: "确定要删除该项目吗？删除后项目文件将永久删除，所有成员将无法访问项目文件。",
      onConfirm: async () => {
        await softDeleteProject(project.id);
        navigate("/project");
      },
    });
  });
}

// ---------- 通用弹窗函数 ----------

async function openInputDialog(options: {
  title: string;
  placeholder: string;
  defaultValue?: string;
  onConfirm: (value: string) => Promise<void>;
}) {
  const popup = document.getElementById("popup");
  if (!popup) return;

  const result = await openDialog(popup, {
    kind: "form",
    title: options.title,
    fields: [{
      name: "value",
      label: options.title,
      placeholder: options.placeholder,
      value: options.defaultValue ?? "",
    }],
  });
  if (!result.confirmed) return;
  const value = (result.values.value ?? "").trim();
  if (!value) {
    await showAlert("提示", "内容不能为空");
    return;
  }
  try {
    await options.onConfirm(value);
  } catch (error) {
    console.error("操作失败:", error);
    await showAlert("操作失败", "请重试");
  }
}

async function openConfirmDialog(options: { message: string; onConfirm: () => Promise<void>; }) {
  const popup = document.getElementById("popup");
  if (!popup) return;

  const result = await openDialog(popup, {
    kind: "confirm",
    title: "确认操作",
    message: options.message,
    danger: true,
  });
  if (!result.confirmed) return;
  try {
    await options.onConfirm();
  } catch (error) {
    console.error("操作失败:", error);
    await showAlert("操作失败", "请重试");
  }
}

/** 页面内错误对话框，替代阻塞式 alert()。 */
async function showAlert(title: string, message: string): Promise<void> {
  const popup = document.getElementById("popup");
  if (popup) {
    await openDialog(popup, { kind: "alert", title, message });
    return;
  }
  const host = document.createElement("div");
  document.body.appendChild(host);
  await openDialog(host, { kind: "alert", title, message });
  host.remove();
}
