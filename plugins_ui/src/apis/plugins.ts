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

export interface CatalogRefreshResult {
  design_plugins: number;
  design_soft: number;
  counts?: Record<string, number>;
  files?: Record<string, string>;
  updated_at?: string;
}

/** 调用 dytes update --discover 将线上 design_plugins / design_soft 包索引同步到本地 web/ 目录。 */
export const refreshCatalog = () =>
  callPluginLib<CatalogRefreshResult>("refresh_catalog", {}, 120000);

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

/** 从包市场安装 / 更新设计插件或设计软件：plugin_lib 调用全局
 *  `dytes install design_plugins <name>`（默认）或 `dytes install design-soft <name>`。 */
export const installPluginPackage = (
  name: string,
  version?: string,
  type?: "design_plugins" | "design_soft",
) =>
  callPluginLib<{ name: string; type?: string; installed: boolean; result?: unknown; output?: string }>(
    "install_package",
    { name, ...(version ? { version } : {}), ...(type ? { type } : {}) },
    300000,
  );

export interface InstallProgress {
  name?: string;
  active?: boolean;
  done?: boolean;
  percent?: number;
  stage?: string;
  error?: string | null;
}

/**
 * 订阅从插件市场安装的进度（plugin_lib.install_progress，经 cyctron SSE 轮询）。
 * 进度 WS 调用被同连接串行占用时仍可更新；返回取消订阅函数。
 */
export const watchInstallProgress = (
  name: string,
  onProgress: (progress: InstallProgress) => void,
): (() => void) => {
  if (typeof EventSource === "undefined") return () => undefined;
  const origin = globalThis.location?.origin ?? "http://127.0.0.1:44944";
  const args = encodeURIComponent(JSON.stringify({ name }));
  const url =
    `${origin}/sse?lib=plugin_lib&symbol=install_progress&args=${args}&interval_ms=300`;
  const source = new EventSource(url);
  const listener = (event: MessageEvent) => {
    try {
      const payload = JSON.parse(String(event.data ?? "")) as {
        data?: InstallProgress;
      };
      if (payload?.data) onProgress(payload.data);
    } catch {
      // 忽略无法解析的 SSE 数据
    }
  };
  source.addEventListener("install_progress", listener as EventListener);
  return () => {
    source.removeEventListener("install_progress", listener as EventListener);
    source.close();
  };
};

/** 卸载插件 / 设计软件：plugin_lib 删除本地目录、libary 库文件、dytes.lock / dytes.json 声明与数据库记录。 */
export const uninstallPlugin = (
  uuid: string,
  name?: string,
  type?: "design_plugins" | "design_soft",
) =>
  callPluginLib<{
    plugin_uuid: string;
    name: string;
    removed: boolean;
    removed_files?: string[];
    warnings?: string[];
  }>(
    "uninstall_plugin",
    { plugin_uuid: uuid, ...(name ? { name } : {}), ...(type ? { type } : {}) },
    60000,
  );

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

// 4. MCP 能力 / FFI 方法（plugin_functions 表）
export interface PluginFunction {
  uuid: string;
  plugin_uuid: string;
  ffi_symbol: string;
  title: string;
  description: string;
  params_schema?: Record<string, unknown> | null;
  params_example?: unknown;
  return_schema?: Record<string, unknown> | null;
  return_example?: unknown;
  use_ai?: number;
  created_at?: number;
  updated_at?: number;
  [key: string]: unknown;
}

export interface FunctionListResult {
  list: PluginFunction[];
  total: number;
  page: number;
  page_size: number;
  next_cursor?: string | null;
  has_more?: boolean;
}

export const getFunctions = (
  params: {
    uuids?: string[];
    plugin_uuid?: string;
    page?: number;
    page_size?: number;
    cursor?: string;
  } = {},
) => callPluginLib<FunctionListResult>("get_functions", params);

// 5. 任务流（designdb taskflow 集合，全局单文档 taskflows 数组）
export interface TaskflowRecord {
  plugin_uuid: string;
  plugin_name: string;
  desc: string;
  ffi_symbol: string;
  [key: string]: unknown;
}

export interface TaskflowResult {
  taskflows: TaskflowRecord[];
}

export const getTaskflow = () =>
  callPluginLib<TaskflowResult>("get_taskflow", {});

export const updateTaskflow = (taskflows: TaskflowRecord[]) =>
  callPluginLib<TaskflowResult>("update_taskflow", { taskflows });

/** 读取全部插件行（游标翻页，最多 1000 条），用于插件下拉与 MCP / Taskflow 关联展示。 */
export const getAllPlugins = async (): Promise<PluginRecord[]> => {
  const all: PluginRecord[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < 10; i++) {
    const res = await getPlugins({
      page: 1,
      page_size: 100,
      ...(cursor ? { cursor } : {}),
    });
    const list = Array.isArray(res?.list) ? res.list : [];
    all.push(...list);
    if (!res?.has_more || !res.next_cursor || list.length === 0) break;
    cursor = res.next_cursor ?? undefined;
  }
  return all;
};

/** 读取全部 MCP / FFI 能力（游标翻页，最多 5000 条）。 */
export const getAllFunctions = async (): Promise<PluginFunction[]> => {
  const all: PluginFunction[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < 50; i++) {
    const res = await getFunctions({
      page: 1,
      page_size: 100,
      ...(cursor ? { cursor } : {}),
    });
    const list = Array.isArray(res?.list) ? res.list : [];
    all.push(...list);
    if (!res?.has_more || !res.next_cursor || list.length === 0) break;
    cursor = res.next_cursor ?? undefined;
  }
  return all;
};
