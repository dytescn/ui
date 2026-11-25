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
  },
) => callPluginLib<{ updated: boolean }>("patch_plugins", { uuid, ...data });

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
