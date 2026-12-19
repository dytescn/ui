// src/apis/screenFiles.ts
// 大屏（screen）设计文件：.screen 工作目录列表、注册与升级（workspace_lib FFI）。
import { callLib } from "./lib.ts";

export interface ScreenWorkDir {
  name: string;
  stem: string;
  work_dir: string;
  project: string | null;
  port: number | null;
  file_uuid: string | null;
  file_name: string | null;
  registered: boolean;
  design_uid: string | null;
  design_name: string | null;
  latest_version_uuid: string | null;
  latest_version_name: string | null;
}

/** 列出 <run_dir>/screen 下的 .screen 工作目录及注册状态。 */
export async function listScreenWorkDirs(): Promise<ScreenWorkDir[]> {
  const data = await callLib("screen_work_dir_list", {});
  return Array.isArray(data?.data?.list) ? data.data.list : [];
}

/** 注册或升级 screen 设计文件（写版本、版本对象映射、文件变动日志、latest_version）。 */
export async function upgradeScreenDesign(options: {
  workDir?: string;
  name?: string;
  project?: string;
  projectUid?: string;
  register?: boolean;
  action?: string;
  logs?: string;
  sourceDir?: string;
  version?: string;
}) {
  const data = await callLib("upgrade_screen_design", {
    work_dir: options.workDir,
    name: options.name,
    project: options.project,
    project_uid: options.projectUid,
    register: options.register ?? false,
    action: options.action,
    logs: options.logs,
    source_dir: options.sourceDir,
    version: options.version,
  });
  return data?.data ?? null;
}
