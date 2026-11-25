// src/apis/type.ts
// material_type CRUD。type_list 只支持 keyword 过滤与分页参数。
import {
  callLib,
  clampPageSize,
  getLib,
  listLib,
  parseWhere,
} from "./lib.ts";

export const insertMaterialType = async (data: any) =>
  await callLib("type_create", data);

export const updateMaterialType = async (id: number, data: any) =>
  await callLib("type_update", { id, ...data });

export const softDeleteMaterialType = async (id: number) =>
  await callLib("type_delete", { id });

export const deleteMaterialType = async (id: number) =>
  await callLib("type_delete", { id, hard: true });

export const getMaterialTypeById = async (id: number) =>
  await getLib("type_get", { id });

export const getMaterialTypeList = async (
  where = "",
  _order = "id DESC",
  limit?: number,
) => {
  const keyword = parseWhere(where).keyword;
  return await listLib("type_list", {
    page: 1,
    page_size: clampPageSize(limit ?? 100),
    ...(keyword ? { keyword } : {}),
  });
};

export const getMaterialTypeByName = async (typeName: string) => {
  const list = await listLib("type_list", {
    page: 1,
    page_size: 100,
    keyword: typeName,
  });
  return list.find((item) => item.type_name === typeName) ?? null;
};

export const getMaterialTypeByUuid = async (uuid: string) =>
  await getLib("type_get", { uuid });
