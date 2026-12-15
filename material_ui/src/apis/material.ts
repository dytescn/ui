// src/apis/material.ts
// material_file CRUD。material_lib 1.0.4 的查询参数为扁平结构，
// 且服务端固定按 id DESC 排序（不再接受 order / filter / limit）。
import {
  callLib,
  clampPageSize,
  getLib,
  listBody,
  listLib,
  pageLib,
} from "./lib.ts";

export const insertMaterialFile = async (data: any) =>
  await callLib("file_create", data);

export const updateMaterialFile = async (id: number, data: any) =>
  await callLib("file_update", { id, ...data });

export const updateMaterialFileByUuid = async (uuid: string, data: any) =>
  await callLib("file_update", { uuid, ...data });

export const softDeleteMaterialFile = async (id: number) =>
  await callLib("file_delete", { id });

export const softDeleteMaterialFileByUuid = async (uuid: string) =>
  await callLib("file_delete", { uuid });

export const deleteMaterialFile = async (id: number) =>
  await callLib("file_delete", { id, hard: true });

export const getMaterialFileById = async (id: number) =>
  await getLib("file_get", { id });

export const getMaterialFileByUuid = async (uuid: string) =>
  await getLib("file_get", { uuid });

export const getMaterialFileList = async (
  where: string | Record<string, unknown> = "",
  _order = "id DESC",
  limit = 40,
) =>
  await listLib(
    "file_list",
    listBody(where, { page: 1, page_size: clampPageSize(limit) }),
  );

export const getMaterialFilePage = async (
  page: number,
  pageSize: number,
  where: string | Record<string, unknown> = "",
) => {
  const data = await pageLib(
    "file_list",
    listBody(where, { page, page_size: clampPageSize(pageSize) }),
  );
  return data.list;
};

export const getMaterialFileCount = async (
  where: string | Record<string, unknown> = "",
) => {
  const data = await pageLib("file_list", listBody(where, { page: 1, page_size: 1 }));
  return data.total;
};

export const getMaterialFilesByProjectUid = async (projectUid: string) =>
  await listLib("file_list", { page: 1, page_size: 100, project_uid: projectUid });

export const getMaterialFilesByOrganUid = async (organUid: string) => {
  // material_lib 的 file_list 不支持 organ_uid 过滤，取第一页后本地筛选。
  const list = await listLib("file_list", { page: 1, page_size: 100 });
  return list.filter((item) => item.organ_uid === organUid);
};

export const getMaterialFilesByTypeUid = async (typeUid: string) =>
  await listLib("file_list", { page: 1, page_size: 100, type_uid: typeUid });
