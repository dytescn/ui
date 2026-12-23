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

/** material_lib `format_list` 返回的单个素材格式规范。 */
export interface MaterialFormatSpecItem {
  kind: string;
  label: string;
  preview: string;
  extensions: string[];
  mimes: string[];
}

/** material_lib `file_preview` 返回的素材预览信息。 */
export interface MaterialPreviewInfo {
  uuid?: string;
  name?: string;
  description?: string;
  type_uid?: string;
  type_name?: string;
  cover?: string;
  fuid?: string;
  format?: string;
  label?: string;
  preview?: string;
  supported?: boolean;
  ext?: string;
  mime?: string;
  size?: number;
  url?: string;
}

/** 读取素材格式规范：图片 / SVG / 字体 / 视频 / 音频。 */
export const getMaterialFormatList = async (): Promise<MaterialFormatSpecItem[]> => {
  const res = await callLib("format_list", {});
  const list = res?.data?.formats;
  return Array.isArray(list) ? list : [];
};

/** 读取单个素材的预览信息与可访问 URL。 */
export const getMaterialFilePreview = async (
  uuid: string,
): Promise<MaterialPreviewInfo | null> => {
  const res = await callLib("file_preview", { uuid });
  return (res?.data ?? null) as MaterialPreviewInfo | null;
};
