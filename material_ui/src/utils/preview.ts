// src/utils/preview.ts
// 素材格式规范与预览模型：与 material_lib 的 format_list / file_preview 保持一致。

/** 素材内容的五类格式；其它格式不在素材规范内。 */
export type MaterialFormatKind = "image" | "svg" | "font" | "video" | "audio";

/** 预览渲染方式：`image` 同时覆盖位图与 SVG，`none` 表示不可内嵌预览。 */
export type MaterialPreviewMode = "image" | "font" | "video" | "audio" | "none";

export interface MaterialFormatSpec {
  kind: MaterialFormatKind;
  label: string;
  mode: MaterialPreviewMode;
  extensions: readonly string[];
}

/** 素材格式规范（与 material_lib `MATERIAL_FORMATS` 一致）。 */
export const MATERIAL_FORMAT_SPECS: readonly MaterialFormatSpec[] = [
  {
    kind: "image",
    label: "图片",
    mode: "image",
    extensions: ["png", "jpg", "jpeg", "gif", "webp", "bmp", "ico"],
  },
  { kind: "svg", label: "SVG 矢量", mode: "image", extensions: ["svg"] },
  {
    kind: "font",
    label: "字体",
    mode: "font",
    extensions: ["ttf", "otf", "woff", "woff2"],
  },
  {
    kind: "video",
    label: "视频",
    mode: "video",
    extensions: ["mp4", "webm", "mov", "m4v"],
  },
  {
    kind: "audio",
    label: "音频",
    mode: "audio",
    extensions: ["mp3", "wav", "ogg", "m4a", "flac"],
  },
];

/** 归一化扩展名：去空白、去前导点、转小写。 */
export function normalizeExt(ext: string): string {
  return String(ext ?? "").trim().replace(/^\./, "").toLowerCase();
}

/** 从 URL / 文件名取小写扩展名（忽略 query 与 hash）。 */
export function extOfUrl(url: string): string {
  const clean = String(url ?? "").split(/[?#]/)[0];
  const name = clean.split("/").pop() ?? "";
  const index = name.lastIndexOf(".");
  if (index <= 0 || index === name.length - 1) return "";
  return normalizeExt(name.slice(index + 1));
}

/** 扩展名 → 格式规范；不在规范内返回 null。 */
export function formatSpecOfExt(ext: string): MaterialFormatSpec | null {
  const value = normalizeExt(ext);
  if (!value) return null;
  return MATERIAL_FORMAT_SPECS.find((spec) => spec.extensions.includes(value)) ?? null;
}

/** 扩展名 → 预览方式（不在规范内为 none）。 */
export function previewModeOfExt(ext: string): MaterialPreviewMode {
  return formatSpecOfExt(ext)?.mode ?? "none";
}

/** 文件大小格式化：B / KB / MB / GB。 */
export function formatFileSize(size: number): string {
  const value = Number(size);
  if (!Number.isFinite(value) || value <= 0) return "";
  if (value < 1024) return `${Math.round(value)} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  if (value < 1024 * 1024 * 1024) {
    return `${(value / 1024 / 1024).toFixed(1)} MB`;
  }
  return `${(value / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

/** material_lib `file_preview` 返回的预览信息。 */
export interface MaterialPreviewInfoLike {
  uuid?: string;
  name?: string;
  type_name?: string;
  description?: string;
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

/** 预览抽屉模型：`mode` 决定渲染分支。 */
export interface MaterialPreviewModel {
  mode: MaterialPreviewMode;
  format: string;
  label: string;
  ext: string;
  format_text: string;
  mime: string;
  size_text: string;
  url: string;
  cover: string;
  supported: boolean;
  unsupported_title: string;
  unsupported_desc: string;
}

/** 把 `file_preview` 结果归一化成预览抽屉模型。 */
export function buildPreviewModel(
  info: MaterialPreviewInfoLike,
): MaterialPreviewModel {
  const url = String(info.url ?? "").trim();
  const cover = String(info.cover ?? "").trim();
  let ext = normalizeExt(String(info.ext ?? ""));
  if (!ext) ext = extOfUrl(url) || extOfUrl(cover);
  const spec = formatSpecOfExt(ext);

  const previewFromServer = String(info.preview ?? "").trim();
  const modeFromServer: MaterialPreviewMode =
    previewFromServer === "image" ||
      previewFromServer === "font" ||
      previewFromServer === "video" ||
      previewFromServer === "audio"
      ? previewFromServer
      : "none";
  const mode = modeFromServer !== "none" ? modeFromServer : (spec?.mode ?? "none");
  const supported = info.supported !== false && mode !== "none" && url !== "";
  const label = String(info.label ?? spec?.label ?? "").trim();
  const format = String(info.format ?? spec?.kind ?? "other").trim() || "other";
  const formatText = ext
    ? (label ? `${label} · ${ext.toUpperCase()}` : ext.toUpperCase())
    : "未知";

  return {
    mode: supported ? mode : "none",
    format,
    label,
    ext,
    format_text: formatText,
    mime: String(info.mime ?? "").trim(),
    size_text: formatFileSize(Number(info.size ?? 0)),
    url,
    cover,
    supported,
    unsupported_title: supported
      ? ""
      : (ext ? `暂不支持预览 ${ext.toUpperCase()} 格式` : "暂不支持预览该素材"),
    unsupported_desc: supported
      ? ""
      : "当前素材格式不在素材规范内；如已提供文件，可在新窗口打开。",
  };
}
