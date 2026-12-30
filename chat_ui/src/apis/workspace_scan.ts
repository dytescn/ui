// src/apis/workspace_scan.ts
// 设计文件扫描任务状态读取 / 确认 / 取消（workspace_lib HTTP FFI）。
export interface WorkspaceScanTask {
  uuid: string;
  status?: string;
  title?: string;
  dialogue_uid?: string;
  project_uid?: string;
  imported_count?: number;
  [key: string]: unknown;
}

interface LibResponse<T> {
  code: number;
  data?: T;
  msg?: string;
}

async function callWorkspaceLib<T>(symbol: string, body: object): Promise<T> {
  const res = await fetch("/workspace_lib", {
    method: "POST",
    headers: {
      "Content-Type": "application/libary",
      "FFI-Symbol": symbol,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`workspace_lib HTTP ${res.status}`);
  const json = await res.json() as LibResponse<T>;
  if (!json || (json.code !== 200 && json.code !== 0)) {
    throw new Error(
      `workspace_lib ${symbol} 失败 (code=${json?.code}): ${json?.msg ?? "unknown"}`,
    );
  }
  return json.data as T;
}

export const getWorkspaceScanTask = (uuid: string) =>
  callWorkspaceLib<WorkspaceScanTask>("scan_task_get", { uuid });

export const confirmWorkspaceScanTask = (uuid: string) =>
  callWorkspaceLib<{
    already_confirmed?: boolean;
    imported_count?: number;
    failed_count?: number;
    task?: WorkspaceScanTask;
  }>("scan_task_confirm", { uuid });

export const updateWorkspaceScanTask = (
  uuid: string,
  status: "confirmed" | "cancelled",
) => callWorkspaceLib<WorkspaceScanTask>("scan_task_update", { uuid, status });
