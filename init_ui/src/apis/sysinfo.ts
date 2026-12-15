// src/apis/sysinfo.ts
// sysinfo 能力库调用：通过 cyctron 的 /sysinfo 路由调用 post_* 符号。

const SYSINFO_URL = "/sysinfo";

type InfoError = Error & { code?: number };

async function sysinfoCall<T = unknown>(
  symbol: string,
  body: Record<string, unknown> = {},
): Promise<T> {
  const response = await fetch(SYSINFO_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/libary",
      "FFI-Symbol": symbol,
    },
    body: JSON.stringify(body),
  });
  const payload = await response.json();
  if (!response.ok || payload.code !== 200) {
    const error = new Error(
      payload?.msg ?? `sysinfo ${symbol} failed: ${response.status}`,
    ) as InfoError;
    error.code = payload?.code ?? response.status;
    throw error;
  }
  return payload.data as T;
}

export interface SystemBasicInfo {
  name?: string | null;
  kernel_version?: string | null;
  os_version?: string | null;
  host_name?: string | null;
  uptime?: number | null;
  boot_time?: number | null;
}

/** 读取系统基础信息（名称、内核版本、OS 版本、主机名等）。 */
export async function getSystemBasicInfo(): Promise<SystemBasicInfo> {
  return await sysinfoCall<SystemBasicInfo>("system_basic_info");
}
