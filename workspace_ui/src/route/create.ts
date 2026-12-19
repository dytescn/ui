// create_project.ts
import { create_project_tpl } from "../templates.ts";
import { insertProject } from "../apis/projects.ts";
import { generateUUID } from "../utils/uuid.ts";
import { navigate } from "../utils/nav.ts";
import type { Tpl } from "@funxdata/pages/tplstype";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

export const create_project = () => {
  const popup = document.getElementById("popup");
  if (!popup) return;

  // 渲染弹窗模板（create_project_tpl 内部是 include，需要经过 TplToHtml 渲染）
  popup.innerHTML = TplToHtml.renderString(create_project_tpl, {});

  // 取消按钮：点击后清空弹窗
  const cancelBtn = popup.querySelector('[data-dialog-action="cancel"]');
  cancelBtn?.addEventListener(
    "click",
    () => {
      popup.innerHTML = "";
    },
    { once: true }
  );

  // 提交按钮：处理创建项目
  const submitBtn = popup.querySelector('[data-dialog-action="confirm"]');
  submitBtn?.addEventListener(
    "click",
    async (e) => {
      e.preventDefault();

      // 防止重复提交（可选：禁用按钮）
      if ((submitBtn as HTMLButtonElement).disabled) return;
      (submitBtn as HTMLButtonElement).disabled = true;

      const input = popup.querySelector(
        '[data-field="name"] input',
      ) as HTMLInputElement;
      const name = input?.value?.trim();
      const errorTip = popup.querySelector(
        '[data-field="name"] .error-tip',
      ) as HTMLElement;

      // 清空错误提示
      errorTip.textContent = "";
      errorTip.className = "error-tip";

      // 校验名称
      if (!name) {
        errorTip.textContent = "请输入项目名称";
        errorTip.classList.add("error");
        (submitBtn as HTMLButtonElement).disabled = false; // 恢复按钮
        return;
      }

      try {
        // 生成 UUID 并插入项目。创建项目只写 projects，不生成任何版本 / 映射 / 日志；
        // 文件升级发生在保存设计文件（save_design）时。
        const uuid = generateUUID();
        const result = await insertProject({ uuid, name });

        // 根据后端返回结构判断成功与否（此处假设成功 code === 200）
        if (result && result.code === 200) {
          popup.innerHTML = ""; // 关闭弹窗
          // 通过 SPA 路由回到项目列表（刷新页面数据）
          navigate("/project");
        } else {
          errorTip.textContent = "创建失败: " + (result?.msg || "未知错误");
          errorTip.classList.add("error");
        }
      } catch (error: any) {
        console.error("创建项目失败:", error);
        errorTip.textContent = "请求失败: " + error.message;
        errorTip.classList.add("error");
      } finally {
        // 无论成功失败，都恢复按钮状态（如果页面已刷新，这一步可能无效但无害）
        (submitBtn as HTMLButtonElement).disabled = false;
      }
    }
  );
};