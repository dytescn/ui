// src/apis/lib.ts
// device 能力库统一调用入口（/device_lib）。
// 请求头 FFI-Symbol 传短名（device_list / device_create ...），
// cyctron 会自动匹配 post_ 前缀导出符号。

export const LIB_URL = "/device_lib";

/** device_lib 分页上限：page_size 会被服务端 clamp 到 1~200。 */
export const MAX_PAGE_SIZE = 200;

export function clampPageSize(size: number): number {
  return Math.max(1, Math.min(MAX_PAGE_SIZE, Math.floor(size)));
}

export class DeviceLibError extends Error {
  code: number;

  constructor(message: string, code: number) {
    super(message);
    this.name = "DeviceLibError";
    this.code = code;
  }
}

export async function callLib<T = unknown>(
  symbol: string,
  body: unknown = {},
): Promise<T> {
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
    throw new DeviceLibError(
      `${symbol} failed (code=${data.code}): ${data.msg ?? "unknown"}`,
      Number(data.code ?? -1),
    );
  }
  return data?.data as T;
}

export async function pageLib<T>(
  symbol: string,
  body: unknown = {},
): Promise<{ list: T[]; page: number; page_size: number; total: number }> {
  const data = await callLib<{
    list?: T[];
    page?: number;
    page_size?: number;
    total?: number;
  }>(symbol, body);
  return {
    list: Array.isArray(data?.list) ? data.list : [],
    page: Number(data?.page ?? 1),
    page_size: Number(data?.page_size ?? 20),
    total: Number(data?.total ?? 0),
  };
}
