// src/apis/designFiles.ts
import { callLib, getLib, listLib } from "./lib.ts";

export const insertDesignFile = async (data: any) =>
  await callLib("design_file_create", data);

export const updateDesignFile = async (id: number, data: any) =>
  await callLib("design_file_update", { id, ...data });

export const deleteDesignFile = async (id: number) =>
  await callLib("design_file_delete", { id, hard: true });

export const deleteDesignFileByUuid = async (uuid: string) =>
  await callLib("design_file_delete", { uuid, hard: true });

export const getDesignFileById = async (id: number) =>
  await getLib("design_file_get", { id });

export const getDesignFilesByProject = async (projectUid: string) =>
  await listLib("design_file_list", { limit: 500, filter: { project_uid: projectUid } });

export const getDesignFilesByType = async (typeUid: string) =>
  await listLib("design_file_list", { limit: 500, filter: { type_uid: typeUid } });

export const getDesignFileByUuid = async (uuid: string) =>
  await getLib("design_file_get", { uuid });

/** 点击文件：将 ostfil 中的设计文件取到本地临时路径并交给对应软件打开。 */
export const openDesignFile = async (uuid: string) => {
  const data = await callLib("open_design", { uuid });
  return data?.data ?? null;
};
