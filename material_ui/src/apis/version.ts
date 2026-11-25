// src/apis/version.ts
// material_version CRUD。version_list 支持 design_uid / fuid / keyword 与分页参数。
import {
  callLib,
  clampPageSize,
  getLib,
  listLib,
  parseWhere,
} from "./lib.ts";

export const insertMaterialVersion = async (data: any) =>
  await callLib("version_create", data);

export const updateMaterialVersion = async (id: number, data: any) =>
  await callLib("version_update", { id, ...data });

export const softDeleteMaterialVersion = async (id: number) =>
  await callLib("version_delete", { id });

export const deleteMaterialVersion = async (id: number) =>
  await callLib("version_delete", { id, hard: true });

export const getMaterialVersionById = async (id: number) =>
  await getLib("version_get", { id });

export const getMaterialVersionList = async (
  where = "",
  _order = "id DESC",
  limit?: number,
) => {
  const filter = parseWhere(where);
  const body: Record<string, unknown> = {
    page: 1,
    page_size: clampPageSize(limit ?? 100),
  };
  if (filter.design_uid !== undefined) body.design_uid = filter.design_uid;
  if (filter.fuid !== undefined) body.fuid = filter.fuid;
  if (filter.keyword !== undefined) body.keyword = filter.keyword;
  return await listLib("version_list", body);
};

export const getMaterialVersionsByDesignUid = async (designUid: string) =>
  await listLib("version_list", {
    page: 1,
    page_size: 100,
    design_uid: designUid,
  });

export const getMaterialVersionsByFuid = async (fuid: string) =>
  await listLib("version_list", { page: 1, page_size: 100, fuid });
