// src/apis/lib.ts
// material 能力库统一调用入口（/material_lib）
//
// material_lib 1.0.4 的 *_list 接口使用扁平分页参数：
// { page, page_size, type_uid?, project_uid?, tag_uuid?, design_uid?, fuid?, keyword?, include_deleted? }
// 不再接受旧的 { filter, limit, order } 结构。

export const LIB_URL = "/material_lib";

/** material_lib 分页上限：page_size 会被服务端 clamp 到 1~100。 */
export const MAX_PAGE_SIZE = 100;

export function clampPageSize(size: number): number {
  return Math.max(1, Math.min(MAX_PAGE_SIZE, Math.floor(size)));
}

export async function callLib<T = any>(symbol: string, body: unknown = {}): Promise<any> {
  const res = await fetch(LIB_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/libary",
      "FFI-Symbol": symbol,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
  const data = await res.json();
  if (data && data.code !== 200 && data.code !== 0) {
    throw new Error(`${symbol} failed (code=${data.code}): ${data.msg ?? "unknown"}`);
  }
  return data;
}

export async function listLib(symbol: string, body: unknown = {}): Promise<any[]> {
  const data = await callLib(symbol, body);
  return Array.isArray(data?.data?.list) ? data.data.list : [];
}

export async function pageLib(symbol: string, body: unknown = {}): Promise<{ list: any[]; total: number }> {
  const data = await callLib(symbol, body);
  return {
    list: Array.isArray(data?.data?.list) ? data.data.list : [],
    total: Number(data?.data?.total ?? 0),
  };
}

export async function getLib(symbol: string, body: unknown = {}): Promise<any | null> {
  try {
    const data = await callLib(symbol, body);
    return data?.data ?? null;
  } catch {
    return null;
  }
}

/** material_lib 各 *_list 接口实际支持的查询字段。 */
const LIST_FIELDS = [
  "type_uid",
  "project_uid",
  "tag_uuid",
  "design_uid",
  "fuid",
  "keyword",
  "include_deleted",
] as const;

/** where 支持旧的 SQL 片段字符串，或直接传入结构化 filter 对象。 */
export function toFilter(
  where: string | Record<string, unknown> = "",
): Record<string, unknown> {
  if (typeof where === "string") return parseWhere(where);
  return where ?? {};
}

/** 把旧的 SQL where 片段/结构化 filter 转换为 material_lib 的扁平分页请求。 */
export function listBody(
  where: string | Record<string, unknown> = "",
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  const filter = toFilter(where);
  const body: Record<string, unknown> = { ...extra };
  for (const key of LIST_FIELDS) {
    if (filter[key] !== undefined) body[key] = filter[key];
  }
  return body;
}

/** 把旧的 SQL where 片段转换为结构化 filter（仅用于本地兜底过滤）。 */
export function parseWhere(where: string): Record<string, unknown> {
  const filter: Record<string, unknown> = {};
  if (!where) return filter;

  const text = where.replace(/[()]/g, "");
  for (const part of text.split(/\s+AND\s+/i)) {
    const likeMatches = [...part.matchAll(/(\w+)\s+LIKE\s+'%([^']*)%'/gi)];
    if (likeMatches.length > 0) {
      filter["keyword"] = likeMatches[0][2];
      continue;
    }
    const eq = part.match(/(\w+)\s*=\s*'?([^']*)'?/i);
    if (!eq) continue;
    const value = eq[2].trim();
    filter[eq[1]] = value !== "" && !Number.isNaN(Number(value)) ? Number(value) : value;
  }
  return filter;
}

export function withId(id: number | null | undefined, data: Record<string, unknown>) {
  return { ...(id ? { id } : {}), ...data };
}
