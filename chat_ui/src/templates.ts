// src/templates.ts
// 整页模板、业务模板与图标统一来自 @funxdata/template；本文件只负责注册全部内置模板。
import type { Tpl } from "@funxdata/pages/tplstype";
import {
  registerTemplateSet,
  templates as builtinTemplates,
} from "@funxdata/template/templates";

export const templates: Record<string, string> = builtinTemplates;

/** 全量注册 template 模板（含整页模板与 include 依赖），sync / async 都能命中。 */
export const registerTemplates = (tpl: Tpl): void => {
  // template 包依赖的 @funxdata/pages 版本(0.0.24)与各 UI 项目的 1.1.x 类型定义不一致，
  // 运行时为同一 TplToHtml 实例，这里按参数类型做一次桥接。
  const target = tpl as unknown as Parameters<typeof registerTemplateSet>[0];
  registerTemplateSet(target, Object.keys(templates), templates);
};
