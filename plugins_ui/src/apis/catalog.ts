// src/apis/catalog.ts
// 设计插件清单：数据来源 /design_plugins/packages.json（本地静态文件，
// 由计划任务每天从 https://packages.funxdata.com/design_plugins/packages.json 同步）。
export interface CatalogPackage {
  uuid: string;
  name: string;
  version: string;
  type?: string;
  updated_at?: string;
}

export interface CatalogResult {
  packages: CatalogPackage[];
  updated_at?: string;
}

export const CATALOG_URL = "/design_plugins/packages.json";

function as_text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

/** 读取本地 /design_plugins/packages.json，兼容 uuid -> {name,version,type} 与旧格式 name -> version。 */
export async function loadCatalog(): Promise<CatalogResult> {
  try {
    const res = await fetch(`${CATALOG_URL}?t=${Date.now()}`, {
      cache: "no-store",
    });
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
          });
        }
      }
    }
    return { packages, updated_at: as_text(data?.updated_at) };
  } catch (error) {
    console.warn("[catalog] 加载设计插件清单失败:", error);
    return { packages: [], updated_at: undefined };
  }
}
