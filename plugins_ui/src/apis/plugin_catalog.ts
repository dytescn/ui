// src/apis/plugin_catalog.ts
// 合并线上包索引（/design_plugins/packages.json、/design_soft/packages.json）与本地已安装数据，
// 得到用于页面展示的列表：安装状态、本地版本、远端版本、是否可更新。
// - 插件：本地数据来自 plugin_lib.get_plugins（游标翻页读取全部）；
// - 软件：线上目录 packages.json + 本地已安装软件（索引外的新装软件也会展示）。
import {
  getAllPlugins,
  syncInstalledPlugins,
  type PluginRecord,
} from "./plugins.ts";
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
  chat_think: "think 类",
  chat_plugins: "插件类",
  chat_reply: "回复类",
  common_plugins: "通用插件",
  coreldraw: "CorelDRAW",
  coreldraw_plugins: "CorelDRAW 插件",
  plugins_coreldraw: "CorelDRAW 插件",
};

/** 对话链路三分类（按 dytes.json 的 plugins_type 分类：think / 插件 / 回复）。 */
export interface PluginCategory {
  key: string;
  title: string;
}

export const PLUGIN_CATEGORIES: PluginCategory[] = [
  { key: "chat_think", title: "think 类" },
  { key: "chat_plugins", title: "插件类" },
  { key: "chat_reply", title: "回复类" },
];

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

/** 本地数据库行是否代表已真正安装（installed=1 或存在安装路径）。 */
function record_installed(record?: PluginRecord): boolean {
  if (!record) return false;
  const flag = Number(record.installed ?? 0);
  return flag === 1 || Boolean(record.install_path);
}

/**
 * 先同步本地已安装包到数据库，再读取全部本地记录（游标翻页，避免 100 条上限）。
 * 同步失败时保留已有数据库内容，但记录警告便于排查。
 */
async function sync_and_load_locals(): Promise<PluginRecord[]> {
  try {
    await syncInstalledPlugins();
  } catch (error) {
    console.warn("[catalog] 同步本地已安装包失败:", error);
  }
  return await getAllPlugins().catch((error) => {
    console.warn("[catalog] 读取本地插件数据库失败:", error);
    return [] as PluginRecord[];
  });
}

/** 插件页目录类型（design_plugins）。 */
export const PLUGIN_DISPLAY_TYPE = "design_plugins";
/** 插件页本地插件展示类型：目录设计插件 + 本地已安装的对话三分类（think / 插件 / 回复）。 */
const LOCAL_DISPLAY_TYPES = new Set([
  PLUGIN_DISPLAY_TYPE,
  "chat_think",
  "chat_plugins",
  "chat_reply",
]);

/** 加载插件索引 + 本地 plugin_lib 数据并合并。 */
export async function loadMergedPlugins(): Promise<MergedPluginsResult> {
  // 先把本地已安装的 sys 库 / 插件目录登记到 plugins 表，保证列表可见。
  const [locals, catalog] = await Promise.all([
    sync_and_load_locals(),
    loadCatalog(PLUGINS_CATALOG_URL),
  ]);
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
    const installed = record_installed(local);
    const hasUpdate = installed && version_newer(remoteVersion, localVersion);
    // 分类以本地插件 dytes.json 的 plugins_type 为准（目录里统一是 design_plugins）；
    // 本地未安装时退回目录类型。
    const localType = local?.plugins_type ? String(local.plugins_type).trim() : "";
    const type = localType || entryType;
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

  // 本地有但线上索引没有的插件也保留展示（design_plugins / chat_plugins 类型）
  for (const local of locals) {
    if (local.uuid && usedLocal.has(String(local.uuid))) continue;
    const type = String(local.plugins_type ?? PLUGIN_DISPLAY_TYPE);
    if (!LOCAL_DISPLAY_TYPES.has(type)) continue;
    const localVersion = local.version ? String(local.version) : "";
    const installed = record_installed(local);
    merged.push({
      ...local,
      uuid: String(local.uuid ?? ""),
      name: String(local.name ?? local.uuid ?? "未命名插件"),
      plugins_type: type,
      version: localVersion,
      local_version: localVersion || undefined,
      installed,
      has_update: false,
      is_local_only: true,
      updated_at_text: format_catalog_date(
        typeof local.updated_at === "string" ? local.updated_at : undefined,
      ),
      type_label: type_label(type),
      status_text: installed
        ? (localVersion ? `已安装 v${localVersion}（本地）` : "已安装（本地）")
        : (localVersion
          ? `本地记录 v${localVersion}（未安装）`
          : "本地记录（未安装）"),
    });
  }

  // 系统软件（plugins_type=sys）归入「系统软件」页签，不在插件列表中展示。
  return {
    plugins: sort_merged(merged.filter((item) => item.plugins_type !== "sys")),
    catalogUpdatedAt: catalog.updated_at,
  };
}

/** 加载系统软件：本地 plugins 表中 plugins_type=sys 的内容（不读取远端设计软件索引）。 */
export async function loadMergedSystemSoftware(): Promise<MergedPluginsResult> {
  const locals = await sync_and_load_locals();
  const merged: MergedPlugin[] = [];
  let latestUpdatedAt = 0;
  for (const local of locals) {
    if (String(local.plugins_type ?? "").trim() !== "sys") continue;
    const localVersion = local.version ? String(local.version) : "";
    const installed = record_installed(local);
    const updatedMs = typeof local.updated_at === "number"
      ? local.updated_at * 1000
      : typeof local.updated_at === "string"
      ? Date.parse(local.updated_at)
      : NaN;
    if (Number.isFinite(updatedMs) && updatedMs > latestUpdatedAt) {
      latestUpdatedAt = updatedMs;
    }
    merged.push({
      ...local,
      uuid: String(local.uuid ?? local.name ?? ""),
      name: String(local.name ?? local.uuid ?? "未命名系统软件"),
      plugins_type: "sys",
      version: localVersion,
      local_version: localVersion || undefined,
      installed,
      has_update: false,
      is_local_only: true,
      updated_at_text: format_catalog_date(
        typeof local.updated_at === "number"
          ? new Date(local.updated_at * 1000).toISOString()
          : typeof local.updated_at === "string"
          ? local.updated_at
          : undefined,
      ),
      type_label: type_label("sys"),
      status_text: installed
        ? (localVersion ? `已安装 v${localVersion}` : "已安装")
        : (localVersion
          ? `本地记录 v${localVersion}（未安装）`
          : "本地记录（未安装）"),
    });
  }
  return {
    plugins: sort_merged(merged),
    catalogUpdatedAt: latestUpdatedAt > 0
      ? new Date(latestUpdatedAt).toISOString()
      : undefined,
  };
}

/** 加载软件索引（design_soft/packages.json）；合并本地已安装软件（含索引外的本地软件）。 */
export async function loadMergedSoftware(): Promise<MergedPluginsResult> {
  const [locals, catalog] = await Promise.all([
    sync_and_load_locals(),
    loadCatalog(SOFTWARE_CATALOG_URL),
  ]);
  const localByName = new Map<string, PluginRecord>();
  const localByUuid = new Map<string, PluginRecord>();
  for (const p of locals) {
    if (p.uuid) localByUuid.set(String(p.uuid), p);
    if (p.name) localByName.set(String(p.name).toLowerCase(), p);
  }
  const usedLocal = new Set<string>();
  const merged: MergedPlugin[] = catalog.packages.map((entry) => {
    const local = localByUuid.get(entry.uuid) ??
      localByName.get(entry.name.toLowerCase());
    if (local?.uuid) usedLocal.add(String(local.uuid));
    const localInstalled = record_installed(local);
    const installed = Boolean(entry.declared) || localInstalled;
    const localVersion = local?.version ? String(local.version) : "";
    const version = localVersion || entry.version || "";
    const remoteVersion = entry.version || version;
    const hasUpdate = localInstalled && version_newer(remoteVersion, localVersion);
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

  // 新安装但尚未进入 packages.json 的本地软件也要展示，避免刷新后“装完看不到”。
  for (const local of locals) {
    if (local.uuid && usedLocal.has(String(local.uuid))) continue;
    if (String(local.plugins_type ?? "") !== "design_soft") continue;
    const localVersion = local.version ? String(local.version) : "";
    const installed = record_installed(local);
    merged.push({
      ...local,
      uuid: String(local.uuid ?? ""),
      name: String(local.name ?? local.uuid ?? "未命名软件"),
      plugins_type: "design_soft",
      version: localVersion,
      local_version: localVersion || undefined,
      installed,
      has_update: false,
      is_local_only: true,
      updated_at_text: format_catalog_date(
        typeof local.updated_at === "number"
          ? new Date(local.updated_at * 1000).toISOString()
          : typeof local.updated_at === "string"
          ? local.updated_at
          : undefined,
      ),
      type_label: type_label("design_soft"),
      status_text: installed
        ? (localVersion ? `已安装 v${localVersion}（本地）` : "已安装（本地）")
        : (localVersion
          ? `本地记录 v${localVersion}（未安装）`
          : "本地记录（未安装）"),
    });
  }

  return { plugins: sort_merged(merged), catalogUpdatedAt: catalog.updated_at };
}
