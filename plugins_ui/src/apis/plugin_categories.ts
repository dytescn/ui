// src/apis/plugin_categories.ts
// plugin_lib 1.1.0 不再提供 plugin_categories 的独立 FFI，
// 分类统一由插件主表的 plugins_type 字段聚合得出。

import { getPlugins } from "./plugins.ts";

export interface CategoryRecord {
  uuid: string;
  type_name?: string;
  count?: number;
  [key: string]: unknown;
}

const UNCATEGORIZED = "未分类";

export const getCategories = async (): Promise<CategoryRecord[]> => {
  const { list } = await getPlugins({ page: 1, page_size: 100 });
  const counts = new Map<string, number>();
  for (const plugin of list) {
    const name = plugin.plugins_type?.trim() || UNCATEGORIZED;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts.entries()].map(([type_name, count]) => ({
    uuid: type_name,
    type_name,
    count,
  }));
};

export const getTopCategories = () => getCategories();

/** 当前插件表只有一级 plugins_type，没有子分类。 */
export const getSubCategories = (_parentUuid: string): Promise<CategoryRecord[]> => Promise.resolve([]);
