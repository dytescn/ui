// src/route/setting.ts
import { workspace_setting_tpl } from "../templates.ts";
import { getProjectByUuid, updateProject, softDeleteProject } from "../apis/projects.ts";
import { navigate } from "../utils/nav.ts";
import {
  tpl_dialog_alert,
  tpl_dialog_confirm,
  tpl_dialog_form,
  tpl_page_error,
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

    // 渲染设置页面
    container.innerHTML = await TplToHtml.renderString(workspace_setting_tpl, {
      projectinfo: project,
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

  popup.innerHTML = await TplToHtml.renderString(tpl_dialog_form, {
    title: options.title,
    fields: [{
      name: "value",
      label: options.title,
      placeholder: options.placeholder,
      value: options.defaultValue ?? "",
    }],
  });

  const input = popup.querySelector(
    '[data-field="value"] input',
  ) as HTMLInputElement;
  const errorTip = popup.querySelector(
    '[data-field="value"] .error-tip',
  ) as HTMLElement;
  const confirmBtn = popup.querySelector(
    '[data-dialog-action="confirm"]',
  ) as HTMLButtonElement;
  const cancelBtn = popup.querySelector(
    '[data-dialog-action="cancel"]',
  ) as HTMLButtonElement;

  cancelBtn?.addEventListener("click", () => {
    popup.innerHTML = "";
  }, { once: true });

  confirmBtn?.addEventListener("click", async () => {
    const value = input?.value?.trim() || "";
    if (!value) {
      errorTip.textContent = "内容不能为空";
      errorTip.classList.add("error");
      return;
    }

    if (confirmBtn.disabled) return;
    confirmBtn.disabled = true;

    try {
      await options.onConfirm(value);
      popup.innerHTML = "";
    } catch (error) {
      console.error("操作失败:", error);
      errorTip.textContent = "操作失败，请重试";
      errorTip.classList.add("error");
      confirmBtn.disabled = false;
    }
  }, { once: true });
}

async function openConfirmDialog(options: { message: string; onConfirm: () => Promise<void>;}) {
  const popup = document.getElementById("popup");
  if (!popup) return;

  popup.innerHTML = await TplToHtml.renderString(tpl_dialog_confirm, {
    title: "确认操作",
    message: options.message,
    danger: true,
  });

  const confirmBtn = popup.querySelector(
    '[data-dialog-action="confirm"]',
  ) as HTMLButtonElement;
  const cancelBtn = popup.querySelector(
    '[data-dialog-action="cancel"]',
  ) as HTMLButtonElement;

  cancelBtn?.addEventListener("click", () => {
    popup.innerHTML = "";
  }, { once: true });

  confirmBtn?.addEventListener("click", async () => {
    if (confirmBtn.disabled) return;
    confirmBtn.disabled = true;

    try {
      await options.onConfirm();
      popup.innerHTML = "";
    } catch (error) {
      console.error("操作失败:", error);
      await showAlert("操作失败", "请重试");
      confirmBtn.disabled = false;
    }
  }, { once: true });
}

/** 页面内错误对话框，替代阻塞式 alert()。 */
async function showAlert(title: string, message: string): Promise<void> {
  const html = await TplToHtml.renderString(tpl_dialog_alert, { title, message });
  const wrapper = document.createElement("div");
  wrapper.innerHTML = html;
  const dialogBox = wrapper.firstElementChild as HTMLElement | null;
  if (!dialogBox) return;
  document.body.appendChild(dialogBox);
  return new Promise((resolve) => {
    const btn = dialogBox.querySelector(
      '[data-dialog-action="confirm"]',
    ) as HTMLButtonElement | null;
    const close = () => {
      dialogBox.remove();
      resolve();
    };
    if (btn) btn.addEventListener("click", close);
    else close();
  });
}