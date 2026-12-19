// src/apis/designFiles.ts
import { callLib, getLib, listLib } from "./lib.ts";

export const insertDesignFile = async (data: any) =>
  await callLib("design_file_create", data);

export const updateDesignFile = async (id: number, data: any) =>
  await callLib("design_file_update", { id, ...data });

export const deleteDesignFile = async (id: number) =>
  await callLib("design_file_delete", { id, hard: true });

export const deleteDesignFileByUuid = async (uuid: string) =>
  await callLib("design_file_delete", { uuid, hard: true });

export const getDesignFileById = async (id: number) =>
  await getLib("design_file_get", { id });

export const getDesignFilesByProject = async (projectUid: string) =>
  await listLib("design_file_list", { limit: 500, filter: { project_uid: projectUid } });

export const getDesignFilesByType = async (typeUid: string) =>
  await listLib("design_file_list", { limit: 500, filter: { type_uid: typeUid } });

export const getDesignFileByUuid = async (uuid: string) =>
  await getLib("design_file_get", { uuid });

/** 点击文件：将 ostfil 中的设计文件取到本地临时路径并交给对应软件打开。 */
export const openDesignFile = async (uuid: string) => {
  const data = await callLib("open_design", { uuid });
  return data?.data ?? null;
};

export interface DesignDirRuleHit {
  rule_type?: string;
  pattern?: string;
  builtin?: boolean;
  uuid?: string;
}

export interface DesignDirMatchResult {
  path: string;
  is_dir: boolean;
  matched: boolean;
  type_uid?: string | null;
  type_name?: string | null;
  rule?: DesignDirRuleHit | null;
}

/**
 * 导入本机文件或目录为设计文件：
 * 文件会迁移进 ostfil 并创建版本；目录按规则匹配设计类型（screen 目录走注册）。
 */
export const importDesign = async (options: {
  projectUid: string;
  path: string;
  typeUid?: string;
  typeName?: string;
  name?: string;
  description?: string;
  createBy?: string;
  saveRule?: boolean;
  ruleType?: string;
  pattern?: string;
}) => {
  const data = await callLib("import_design", {
    project_uid: options.projectUid,
    path: options.path,
    type_uid: options.typeUid,
    type_name: options.typeName,
    name: options.name,
    description: options.description,
    create_by: options.createBy,
    save_rule: options.saveRule,
    rule_type: options.ruleType,
    pattern: options.pattern,
  });
  return data?.data ?? null;
};

/** 目录匹配：返回目录命中的规则与设计类型。 */
export const designDirMatch = async (
  path: string,
): Promise<DesignDirMatchResult> => {
  const data = await callLib("design_dir_match", { path });
  return data?.data ?? { path, is_dir: false, matched: false };
};

/** 保存目录匹配规则（目录路径 / 目录名后缀 / 目录包含文件 → 设计类型）。 */
export const createDesignDirRule = async (rule: {
  type_uid?: string;
  type_name?: string;
  rule_type: string;
  pattern: string;
}) => {
  const data = await callLib("design_dir_rule_create", rule);
  return data?.data ?? null;
};

/** 列出目录匹配规则。 */
export const listDesignDirRules = async () => {
  const data = await callLib("design_dir_rule_list", { limit: 500 });
  return Array.isArray(data?.data?.list) ? data.data.list : [];
};
