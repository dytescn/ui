// src/apis/designVersions.ts
import { callLib, getLib, listLib } from "./lib.ts";

export const insertDesignVersion = async (data: any) =>
  await callLib("design_version_create", data);

export const updateDesignVersion = async (id: number, data: any) =>
  await callLib("design_version_update", { id, ...data });

export const deleteDesignVersion = async (id: number) =>
  await callLib("design_version_delete", { id, hard: true });

export const getDesignVersionById = async (id: number) =>
  await getLib("design_version_get", { id });

export const getDesignVersionsByDesign = async (designUid: string) =>
  await listLib("design_version_list", { limit: 500, filter: { design_uid: designUid } });

export const getDesignVersionsByChild = async (childUid: string) =>
  await listLib("design_version_list", { limit: 500, filter: { child_uid: childUid } });

/** 版本抽屉：按项目或单个设计文件查询版本更新历史（含设计文件名）。 */
export const getDesignVersionHistory = async (
  projectUid: string,
  designUid?: string,
  limit = 200,
) =>
  await listLib("design_version_history", {
    project_uid: projectUid,
    design_uid: designUid,
    limit,
  });

/** 版本对象映射：每个版本 uuid 对应 designdb 的库 / 集合 / 对象信息。 */
export const insertDesignVersionObject = async (data: any) =>
  await callLib("design_version_object_create", data);

export const updateDesignVersionObject = async (id: number, data: any) =>
  await callLib("design_version_object_update", { id, ...data });

export const deleteDesignVersionObject = async (id: number) =>
  await callLib("design_version_object_delete", { id, hard: true });

export const getDesignVersionObjectsByVersion = async (versionUid: string) =>
  await listLib("design_version_object_list", {
    limit: 500,
    filter: { version_uuid: versionUid },
  });

export const getDesignVersionObjectsByDesign = async (designUid: string) =>
  await listLib("design_version_object_list", {
    limit: 500,
    filter: { design_uid: designUid },
  });

export const getDesignVersionObjectsByProject = async (projectUid: string) =>
  await listLib("design_version_object_list", {
    limit: 500,
    filter: { project_uid: projectUid },
  });
