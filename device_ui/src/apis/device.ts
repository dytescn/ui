// src/apis/device.ts
// device_lib 设备 CRUD 封装。
// 字段与错误码见同目录 device.md 与 sys/device_lib/docs/mcp.md。

import { callLib, clampPageSize, pageLib } from "./lib.ts";

export { DeviceLibError } from "./lib.ts";

export interface DeviceRecord {
  id: number;
  uuid: string;
  name: string;
  device_type: string;
  model: string;
  brand: string;
  serial_number: string;
  ip: string;
  port: number;
  protocol: string;
  account: string;
  password?: string;
  location: string;
  description: string;
  status: number;
  remark: string;
  created_at?: string;
  updated_at?: string;
  deleted_at?: string | null;
  [key: string]: unknown;
}

export interface DeviceListParams {
  page?: number;
  page_size?: number;
  keyword?: string;
  device_type?: string;
  model?: string;
  brand?: string;
  ip?: string;
  protocol?: string;
  account?: string;
  status?: number;
  include_deleted?: boolean;
  order?: string;
}

export interface DeviceListResult {
  list: DeviceRecord[];
  page: number;
  page_size: number;
  total: number;
}

export interface DeviceCreateInput {
  uuid?: string;
  name: string;
  device_type?: string;
  model?: string;
  brand?: string;
  serial_number?: string;
  ip?: string;
  port?: number;
  protocol?: string;
  account?: string;
  password?: string;
  location?: string;
  description?: string;
  status?: number;
  remark?: string;
}

export interface DeviceUpdateInput extends Partial<DeviceCreateInput> {
  id?: number;
  uuid?: string;
}

export interface DeviceDeleteInput {
  id?: number;
  uuid?: string;
  hard?: boolean;
}

export interface DeviceTypeOption {
  value: string;
  label: string;
}

/** 常用设备分类；页面会再合并列表里出现的自定义 device_type。 */
export const DEVICE_TYPE_OPTIONS: DeviceTypeOption[] = [
  { value: "printer", label: "打印机" },
  { value: "computer", label: "电脑" },
  { value: "server", label: "服务器" },
  { value: "network", label: "网络设备" },
  { value: "other", label: "其他" },
];

export function deviceTypeLabel(value?: string): string {
  const key = String(value ?? "").trim();
  if (!key) return "未分类";
  return DEVICE_TYPE_OPTIONS.find((item) => item.value === key)?.label ?? key;
}

/** 只保留列表接口允许的字段，避免把 undefined / 空筛选传给服务端。 */
function buildListBody(params: DeviceListParams): Record<string, unknown> {
  const body: Record<string, unknown> = {
    page: Math.max(1, Math.floor(params.page ?? 1)),
    page_size: clampPageSize(params.page_size ?? 20),
  };
  const stringFields = [
    "keyword",
    "device_type",
    "model",
    "brand",
    "ip",
    "protocol",
    "account",
    "order",
  ] as const;
  for (const key of stringFields) {
    const value = params[key];
    if (typeof value === "string" && value.trim() !== "") {
      body[key] = value.trim();
    }
  }
  if (params.status === 0 || params.status === 1) body.status = params.status;
  if (params.include_deleted === true) body.include_deleted = true;
  return body;
}

export const listDevices = (params: DeviceListParams = {}) =>
  pageLib<DeviceRecord>("device_list", buildListBody(params));

export const getDevice = (params: {
  id?: number;
  uuid?: string;
  include_deleted?: boolean;
  reveal_password?: boolean;
}) => callLib<DeviceRecord>("device_get", params);

export const createDevice = (data: DeviceCreateInput) =>
  callLib<DeviceRecord>("device_create", data);

export const updateDevice = (data: DeviceUpdateInput) =>
  callLib<DeviceRecord>("device_update", data);

export const deleteDevice = (data: DeviceDeleteInput) =>
  callLib<{ id: number; uuid: string; hard: boolean }>("device_delete", data);
