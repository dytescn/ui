// src/apis/catalog.ts
// 线上包索引：数据来源 /design_plugins/packages.json 与 /design_soft/packages.json
// （本地静态文件，由计划任务每天通过 `dytes update --discover`（S3 直连，不经 CDN）同步）。
export interface CatalogPackage {
  uuid: string;
  name: string;
  version: string;
  type?: string;
  updated_at?: string;
  /** dytes 输出中的 [已声明] 状态（本地 dytes.json 是否声明该依赖）。 */
  declared?: boolean;
}

export interface CatalogResult {
  packages: CatalogPackage[];
  updated_at?: string;
}

export const PLUGINS_CATALOG_URL = "/design_plugins/packages.json";
export const SOFTWARE_CATALOG_URL = "/design_soft/packages.json";

function as_text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

/** 读取线上包索引，兼容 uuid -> {name,version,type} 与旧格式 name -> version。 */
export async function loadCatalog(
  url: string = PLUGINS_CATALOG_URL,
): Promise<CatalogResult> {
  try {
    const res = await fetch(`${url}?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const packages: CatalogPackage[] = [];
    const pkgs = data?.packages;
    if (pkgs && typeof pkgs === "object") {
      for (const [key, value] of Object.entries(pkgs as Record<string, unknown>)) {
        if (typeof value === "string") {
          // 旧格式：name -> version
          packages.push({ uuid: key, name: key, version: value });
        } else if (value && typeof value === "object") {
          const v = value as Record<string, unknown>;
          packages.push({
            uuid: as_text(v.uuid) || key,
            name: as_text(v.name) || key,
            version: String(v.version ?? ""),
            type: as_text(v.type),
            updated_at: as_text(v.updated_at),
            declared: typeof v.declared === "boolean" ? v.declared : undefined,
          });
        }
      }
    }
    return { packages, updated_at: as_text(data?.updated_at) };
  } catch (error) {
    console.warn(`[catalog] 加载包索引失败 (${url}):`, error);
    return { packages: [], updated_at: undefined };
  }
}
