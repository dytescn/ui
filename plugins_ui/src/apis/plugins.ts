// src/apis/plugins.ts
// 插件主表 API：全部通过 plugin_lib 1.1.0。
//
// 最新 FFI：
// - get_plugins    列表 {page?, page_size?, keyword?, status?, target?, platform?, cursor?}
//                  详情 {uuid} 或 {name}
// - post_plugins   新增
// - patch_plugins  部分更新 {uuid, enabled?, status?, cover?, mask?}
// - update_plugins 全量更新
// - delete_plugins 删除 {plugin_uuid} 或 {name}
// - install_plugin / update_plugin 按目录安装 / 更新（由 dytes 调用）

import { callPluginLib } from "./plugin_lib.ts";

export interface PluginListParams {
  keyword?: string;
  status?: string;
  target?: string;
  platform?: string;
  page?: number;
  page_size?: number;
  cursor?: string;
}

export interface PluginRecord {
  uuid: string;
  name?: string;
  desc?: string;
  plugins_type?: string;
  version?: string;
  target?: string;
  platform?: string;
  status?: string;
  installed?: number;
  install_path?: string;
  enabled?: number;
  mask?: number;
  cover?: string;
  [key: string]: unknown;
}

export interface PluginListResult {
  list: PluginRecord[];
  total: number;
  page: number;
  page_size: number;
  next_cursor?: string | null;
  has_more?: boolean;
}

// 1. 列表 / 详情
export const getPlugins = (params: PluginListParams = {}) =>
  callPluginLib<PluginListResult>("get_plugins", params);

/** get_plugins 带 uuid / name 时返回单个插件详情。 */
export const getPluginByUuid = (uuid: string) =>
  callPluginLib<PluginRecord>("get_plugins", { uuid });

export const getPluginByName = (name: string) =>
  callPluginLib<PluginRecord>("get_plugins", { name });

/** 分类在 plugin_lib 1.1.0 中由 plugins_type 表示，需在本地过滤。 */
export const getPluginsByCategory = async (
  categoryId: string,
  params: PluginListParams = {},
) => {
  const result = await getPlugins({ ...params, page_size: 100 });
  return {
    ...result,
    list: result.list.filter((item) => item.plugins_type === categoryId),
  };
};

export const getPluginsByStatus = (status: string, params: PluginListParams = {}) =>
  getPlugins({ ...params, status });

// 2. 新增 / 更新 / 删除
export const insertPlugin = (data: Record<string, unknown>) =>
  callPluginLib<{ uuid: string }>("post_plugins", data);

export const patchPlugin = (
  uuid: string,
  data: {
    enabled?: boolean | number;
    status?: string;
    cover?: string;
    mask?: number;
    name?: string;
    desc?: string;
  },
) => callPluginLib<{ updated: boolean }>("patch_plugins", { uuid, ...data });

/** 扫描本地已安装的软件 / 库并登记到 plugins 表（libary sys / plugins / apps）。 */
export const syncInstalledPlugins = () =>
  callPluginLib<{
    added: number;
    updated: number;
    skipped: number;
    items: { uuid: string; name: string; status: string }[];
  }>("sync_installed_plugins", {});

// 2.1 技能（designdb skills 集合）
export interface SkillSummary {
  id: string;
  plugin_uuid?: string;
  name?: string;
  description?: string;
  category?: string;
  trigger?: string;
  is_system?: number;
  is_enabled?: number;
  sort?: number;
  version?: number;
  [key: string]: unknown;
}

export interface SkillDetail extends SkillSummary {
  content?: string;
  params_schema?: Record<string, unknown>;
}

export interface SkillListResult {
  list: SkillSummary[];
  total: number;
  page: number;
  page_size: number;
  next_cursor?: string | null;
  has_more?: boolean;
}

export const getSkills = (params: { plugin_uuid?: string; page?: number; page_size?: number } = {}) =>
  callPluginLib<SkillListResult>("get_skills", params);

export const getSkill = (id: string) =>
  callPluginLib<SkillDetail>("get_skill", { id });

export const postSkill = (data: {
  id: string;
  plugin_uuid: string;
  name: string;
  category: string;
  description?: string;
  content?: string;
  trigger?: string;
  params_schema?: Record<string, unknown>;
  is_enabled?: boolean | number;
  is_system?: boolean | number;
  sort?: number;
}) => callPluginLib<SkillDetail>("post_skills", data);

export const updateSkill = (
  id: string,
  data: {
    name?: string;
    description?: string;
    category?: string;
    content?: string;
    trigger?: string;
    params_schema?: Record<string, unknown>;
    is_enabled?: boolean | number;
    is_system?: boolean | number;
    sort?: number;
  },
) => callPluginLib<SkillDetail>("update_skills", { id, ...data });

export const deleteSkill = (id: string) =>
  callPluginLib<{ id: string; deleted: boolean }>("delete_skills", { id });

export const removePlugin = (uuid: string) =>
  callPluginLib<{ plugin_uuid: string; deleted: boolean }>("delete_plugins", {
    plugin_uuid: uuid,
  });

// 3. 按目录安装 / 更新（由 dytes 安装流程调用）
export const installPluginFromDir = (dir: string) =>
  callPluginLib<{ plugin_uuid: string; name: string; version: string }>(
    "install_plugin",
    { dir },
  );

export const updatePluginFromDir = (dir: string) =>
  callPluginLib<{ plugin_uuid: string; name: string; from_version: string; to_version: string }>(
    "update_plugin",
    { dir },
  );
