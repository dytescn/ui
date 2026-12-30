// src/apis/material_scan.ts
// 素材扫描任务状态读取 / 更新（material_lib HTTP FFI）。
export interface MaterialScanTask {
  uuid: string;
  status?: string;
  title?: string;
  dialogue_uid?: string;
  [key: string]: unknown;
}

interface LibResponse<T> {
  code: number;
  data?: T;
  msg?: string;
}

async function callMaterialLib<T>(symbol: string, body: object): Promise<T> {
  const res = await fetch("/material_lib", {
    method: "POST",
    headers: {
      "Content-Type": "application/libary",
      "FFI-Symbol": symbol,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`material_lib HTTP ${res.status}`);
  const json = await res.json() as LibResponse<T>;
  if (!json || (json.code !== 200 && json.code !== 0)) {
    throw new Error(
      `material_lib ${symbol} 失败 (code=${json?.code}): ${json?.msg ?? "unknown"}`,
    );
  }
  return json.data as T;
}

export const getMaterialScanTask = (uuid: string) =>
  callMaterialLib<MaterialScanTask>("scan_task_get", { uuid });

export const updateMaterialScanTask = (
  uuid: string,
  status: "confirmed" | "cancelled",
) => callMaterialLib<MaterialScanTask>("scan_task_update", { uuid, status });
