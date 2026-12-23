// src/route/create.ts
import { insertProject } from "../apis/projects.ts";
import { generateUUID } from "../utils/uuid.ts";
import { navigate } from "../utils/nav.ts";
import { openDialog } from "@funxdata/template/uicomps";

export const create_project = async () => {
  const popup = document.getElementById("popup");
  if (!popup) return;

  const result = await openDialog(popup, {
    kind: "form",
    title: "新建项目",
    fields: [{
      name: "name",
      label: "项目名称",
      placeholder: "请输入项目名称",
    }],
  });
  if (!result.confirmed) return;

  const name = (result.values.name ?? "").trim();
  if (!name) {
    await openDialog(popup, { kind: "alert", title: "提示", message: "请输入项目名称" });
    return;
  }

  try {
    // 生成 UUID 并插入项目。创建项目只写 projects，不生成任何版本 / 映射 / 日志；
    // 文件升级发生在保存设计文件（save_design）时。
    const uuid = generateUUID();
    const res = await insertProject({ uuid, name });

    // 根据后端返回结构判断成功与否（此处假设成功 code === 200）
    if (res && res.code === 200) {
      // 通过 SPA 路由回到项目列表（刷新页面数据）
      navigate("/project");
    } else {
      await openDialog(popup, {
        kind: "alert",
        title: "创建失败",
        message: res?.msg || "未知错误",
      });
    }
  } catch (error: any) {
    console.error("创建项目失败:", error);
    await openDialog(popup, {
      kind: "alert",
      title: "请求失败",
      message: String(error?.message ?? error),
    });
  }
};