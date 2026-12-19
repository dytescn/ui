// src/apis/designFileLogs.ts
// 设计文件变动日志：按文件 uuid（design_uid）记录新建 / 升版 / 删除等变动。
import { callLib, getLib, listLib } from "./lib.ts";

export const insertDesignFileLog = async (data: any) =>
  await callLib("design_file_log_create", data);

export const deleteDesignFileLog = async (id: number) =>
  await callLib("design_file_log_delete", { id, hard: true });

export const getDesignFileLogById = async (id: number) =>
  await getLib("design_file_log_get", { id });

export const getDesignFileLogsByDesign = async (designUid: string) =>
  await listLib("design_file_log_list", {
    limit: 500,
    filter: { design_uid: designUid },
  });

export const getDesignFileLogsByProject = async (projectUid: string) =>
  await listLib("design_file_log_list", {
    limit: 500,
    filter: { project_uid: projectUid },
  });
