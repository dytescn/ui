// src/apis/plugin_catalog.ts
// 合并线上包索引（/design_plugins/packages.json、/design_soft/packages.json）与本地已安装数据，
// 得到用于页面展示的列表：安装状态、本地版本、远端版本、是否可更新。
// - 插件：本地数据来自 plugin_lib.get_plugins；
// - 软件：本地状态来自索引中的 declared（dytes update --discover 的 [已声明] 标记）。
import { getPlugins, syncInstalledPlugins, type PluginRecord } from "./plugins.ts";
import {
  loadCatalog,
  PLUGINS_CATALOG_URL,
  SOFTWARE_CATALOG_URL,
} from "./catalog.ts";

export interface MergedPlugin extends Omit<PluginRecord, "installed" | "name"> {
  uuid: string;
  name: string;
  plugins_type: string;
  installed: boolean;
  version?: string;
  local_version?: string;
  remote_version?: string;
  remote_updated_at?: string;
  updated_at_text?: string;
  has_update: boolean;
  is_local_only?: boolean;
  status_text: string;
  type_label: string;
}

/** 包类型（plugins_type / catalog.type）的展示名称。 */
export const TYPE_LABELS: Record<string, string> = {
  design_plugins: "设计插件",
  design_soft: "软件",
  plugins: "插件",
  sys: "系统软件",
  sys_plugins: "系统插件",
  chat_plugins: "对话插件",
  common_plugins: "通用插件",
  coreldraw: "CorelDRAW",
  coreldraw_plugins: "CorelDRAW 插件",
};

export function type_label(type?: string): string {
  const key = (type ?? "").trim();
  if (!key) return "未分类";
  return TYPE_LABELS[key] ?? key;
}

function version_newer(remote?: string, local?: string): boolean {
  if (!remote || !local) return false;
  const r = remote.split(/[.-]/).map((s) => parseInt(s, 10) || 0);
  const l = local.split(/[.-]/).map((s) => parseInt(s, 10) || 0);
  for (let i = 0; i < Math.max(r.length, l.length); i++) {
    const a = r[i] ?? 0;
    const b = l[i] ?? 0;
    if (a !== b) return a > b;
  }
  return false;
}

/** ISO 时间格式化为 YYYY-MM-DD（本地时区）。 */
export function format_catalog_date(iso?: string): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export interface MergedPluginsResult {
  plugins: MergedPlugin[];
  catalogUpdatedAt?: string;
}

/** 已安装优先，其余按名称排序。 */
function sort_merged(list: MergedPlugin[]): MergedPlugin[] {
  return list.sort((a, b) =>
    (Number(b.installed) - Number(a.installed)) || a.name.localeCompare(b.name)
  );
}

/** 插件页仅展示该类型（design_plugins）；其它类型（sys 系统库、sys_plugins 等）不在插件页展示。 */
export const PLUGIN_DISPLAY_TYPE = "design_plugins";

/** 加载插件索引 + 本地 plugin_lib 数据并合并。 */
export async function loadMergedPlugins(): Promise<MergedPluginsResult> {
  // 先把本地已安装的 sys 库 / 插件目录登记到 plugins 表，保证列表可见。
  await syncInstalledPlugins().catch(() => undefined);
  const [localRes, catalog] = await Promise.all([
    getPlugins({ page: 1, page_size: 200 }).catch(() => ({
      list: [] as PluginRecord[],
    })),
    loadCatalog(PLUGINS_CATALOG_URL),
  ]);
  const locals: PluginRecord[] = Array.isArray(localRes?.list)
    ? localRes.list
    : [];
  const byUuid = new Map<string, PluginRecord>();
  const byName = new Map<string, PluginRecord>();
  for (const p of locals) {
    if (p.uuid) byUuid.set(String(p.uuid), p);
    if (p.name) byName.set(String(p.name).toLowerCase(), p);
  }

  const merged: MergedPlugin[] = [];
  const usedLocal = new Set<string>();
  for (const entry of catalog.packages) {
    const entryType = String(entry.type ?? PLUGIN_DISPLAY_TYPE);
    if (entryType !== PLUGIN_DISPLAY_TYPE) continue;
    const local = byUuid.get(entry.uuid) ??
      byName.get(entry.name.toLowerCase());
    if (local?.uuid) usedLocal.add(String(local.uuid));
    const localVersion = local?.version ? String(local.version) : "";
    const remoteVersion = entry.version || localVersion;
    const installed = Boolean(local);
    const hasUpdate = installed && version_newer(remoteVersion, localVersion);
    const type = entryType;
    const localUpdatedAt = typeof local?.updated_at === "string"
      ? local.updated_at
      : undefined;
    merged.push({
      ...(local ?? {}),
      uuid: String(local?.uuid ?? entry.uuid ?? entry.name),
      name: String(local?.name ?? entry.name),
      plugins_type: type,
      version: remoteVersion,
      local_version: localVersion || undefined,
      remote_version: remoteVersion || undefined,
      remote_updated_at: entry.updated_at,
      updated_at_text: format_catalog_date(entry.updated_at ?? localUpdatedAt),
      installed,
      has_update: hasUpdate,
      type_label: type_label(type),
      status_text: installed
        ? (hasUpdate
          ? `已安装 v${localVersion} → 可更新 v${remoteVersion}`
          : `已安装 v${localVersion || "-"}`)
        : (remoteVersion ? `未安装 · 远端 v${remoteVersion}` : "未安装"),
    });
  }

  // 本地有但线上索引没有的插件也保留展示（仅 design_plugins 类型）
  for (const local of locals) {
    if (local.uuid && usedLocal.has(String(local.uuid))) continue;
    const type = String(local.plugins_type ?? PLUGIN_DISPLAY_TYPE);
    if (type !== PLUGIN_DISPLAY_TYPE) continue;
    const localVersion = local.version ? String(local.version) : "";
    merged.push({
      ...local,
      uuid: String(local.uuid ?? ""),
      name: String(local.name ?? local.uuid ?? "未命名插件"),
      plugins_type: type,
      version: localVersion,
      local_version: localVersion || undefined,
      installed: true,
      has_update: false,
      is_local_only: true,
      updated_at_text: format_catalog_date(
        typeof local.updated_at === "string" ? local.updated_at : undefined,
      ),
      type_label: type_label(type),
      status_text: localVersion
        ? `已安装 v${localVersion}（本地）`
        : "已安装（本地）",
    });
  }

  return { plugins: sort_merged(merged), catalogUpdatedAt: catalog.updated_at };
}

/** 加载软件索引（design_soft/packages.json）；本地安装状态取 declared 或本地插件记录。 */
export async function loadMergedSoftware(): Promise<MergedPluginsResult> {
  await syncInstalledPlugins().catch(() => undefined);
  const [catalog, localRes] = await Promise.all([
    loadCatalog(SOFTWARE_CATALOG_URL),
    getPlugins({ page: 1, page_size: 200 }).catch(() => ({
      list: [] as PluginRecord[],
    })),
  ]);
  const locals: PluginRecord[] = Array.isArray(localRes?.list)
    ? localRes.list
    : [];
  const localByName = new Map<string, PluginRecord>();
  const localByUuid = new Map<string, PluginRecord>();
  for (const p of locals) {
    if (p.uuid) localByUuid.set(String(p.uuid), p);
    if (p.name) localByName.set(String(p.name).toLowerCase(), p);
  }
  const merged: MergedPlugin[] = catalog.packages.map((entry) => {
    const local = localByUuid.get(entry.uuid) ??
      localByName.get(entry.name.toLowerCase());
    const installed = Boolean(entry.declared) || Boolean(local);
    const localVersion = local?.version ? String(local.version) : "";
    const version = localVersion || entry.version || "";
    const remoteVersion = entry.version || version;
    const hasUpdate = Boolean(local) && version_newer(remoteVersion, localVersion);
    return {
      ...(local ?? {}),
      uuid: String(local?.uuid ?? entry.uuid),
      name: String(local?.name ?? entry.name),
      desc: local?.desc,
      plugins_type: "design_soft",
      version,
      local_version: localVersion || undefined,
      remote_version: remoteVersion || undefined,
      remote_updated_at: entry.updated_at,
      updated_at_text: format_catalog_date(entry.updated_at),
      installed,
      has_update: hasUpdate,
      type_label: type_label("design_soft"),
      status_text: installed
        ? (hasUpdate
          ? `已安装 v${localVersion} → 可更新 v${remoteVersion}`
          : `已安装 v${version || "-"}`)
        : (remoteVersion ? `未安装 · 远端 v${remoteVersion}` : "未安装"),
    };
  });
  return { plugins: sort_merged(merged), catalogUpdatedAt: catalog.updated_at };
}
