// src/apis/plugin_categories.ts
// 分类由插件列表的 plugins_type（本地） / type（远端清单）聚合得出。
import { loadMergedPlugins, type_label } from "./plugin_catalog.ts";

export interface CategoryRecord {
  uuid: string;
  type_name?: string;
  label?: string;
  count?: number;
  [key: string]: unknown;
}

const UNCATEGORIZED = "未分类";

export const getCategories = async (): Promise<CategoryRecord[]> => {
  const { plugins } = await loadMergedPlugins();
  const counts = new Map<string, number>();
  for (const plugin of plugins) {
    const name = plugin.plugins_type?.trim() || UNCATEGORIZED;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts.entries()].map(([type_name, count]) => ({
    uuid: type_name,
    type_name,
    label: type_label(type_name === UNCATEGORIZED ? "" : type_name),
    count,
  }));
};

export const getTopCategories = () => getCategories();

/** 当前插件表只有一级 plugins_type，没有子分类。 */
export const getSubCategories = (_parentUuid: string): Promise<CategoryRecord[]> => Promise.resolve([]);
