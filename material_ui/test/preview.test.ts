// test/preview.test.ts
// 验证素材格式规范 / 预览模型（src/utils/preview.ts）与 material_lib 预览接口封装。
import {
  buildPreviewModel,
  extOfUrl,
  formatFileSize,
  previewModeOfExt,
} from "../src/utils/preview.ts";
import {
  getMaterialFilePreview,
  getMaterialFormatList,
} from "../src/apis/material.ts";

const assertEquals = (actual: unknown, expected: unknown, message?: string) => {
  const left = JSON.stringify(actual);
  const right = JSON.stringify(expected);
  if (left !== right) {
    throw new Error(`${message ?? "assertEquals"}: ${left} !== ${right}`);
  }
};

Deno.test("extOfUrl 解析扩展名并忽略 query / hash", () => {
  assertEquals(extOfUrl("/assets/abc.svg"), "svg");
  assertEquals(extOfUrl("/assets/abc.MP4?t=1"), "mp4");
  assertEquals(extOfUrl("/assets/abc.woff2#x"), "woff2");
  assertEquals(extOfUrl(""), "");
  assertEquals(extOfUrl("/assets/noext"), "");
});

Deno.test("previewModeOfExt 覆盖素材规范五类格式", () => {
  assertEquals(previewModeOfExt("png"), "image");
  assertEquals(previewModeOfExt("SVG"), "image");
  assertEquals(previewModeOfExt("woff2"), "font");
  assertEquals(previewModeOfExt("mp4"), "video");
  assertEquals(previewModeOfExt("mp3"), "audio");
  assertEquals(previewModeOfExt("cdr"), "none");
  assertEquals(previewModeOfExt(""), "none");
});

Deno.test("formatFileSize 输出可读单位", () => {
  assertEquals(formatFileSize(0), "");
  assertEquals(formatFileSize(512), "512 B");
  assertEquals(formatFileSize(2048), "2.0 KB");
  assertEquals(formatFileSize(2 * 1024 * 1024), "2.0 MB");
});

Deno.test("buildPreviewModel 归一化各格式预览", () => {
  const image = buildPreviewModel({
    name: "封面图",
    format: "image",
    label: "图片",
    preview: "image",
    ext: "png",
    mime: "image/png",
    size: 4732,
    cover: "/assets/a.png",
    url: "/assets/a.png",
    supported: true,
  });
  assertEquals(image.mode, "image");
  assertEquals(image.url, "/assets/a.png");
  assertEquals(image.format_text, "图片 · PNG");
  assertEquals(image.size_text, "4.6 KB");
  assertEquals(image.supported, true);

  const font = buildPreviewModel({
    name: "Inter",
    format: "font",
    label: "字体",
    preview: "font",
    ext: "woff2",
    url: "/assets/b.woff2",
    cover: "/assets/b.svg",
  });
  assertEquals(font.mode, "font");
  assertEquals(font.url, "/assets/b.woff2");

  const video = buildPreviewModel({
    format: "video",
    preview: "video",
    ext: "mp4",
    url: "/assets/c.mp4",
  });
  assertEquals(video.mode, "video");

  const audio = buildPreviewModel({ preview: "audio", url: "/assets/d.mp3" });
  assertEquals(audio.mode, "audio");
  assertEquals(audio.ext, "mp3");

  const unsupported = buildPreviewModel({
    format: "other",
    preview: "none",
    ext: "exe",
    supported: false,
    cover: "/assets/x.svg",
    url: "",
  });
  assertEquals(unsupported.mode, "none");
  assertEquals(unsupported.supported, false);
  if (!unsupported.unsupported_title.includes("EXE")) {
    throw new Error(`unexpected title: ${unsupported.unsupported_title}`);
  }
});

Deno.test("getMaterialFilePreview / getMaterialFormatList 调用 material_lib", async () => {
  const originalFetch = globalThis.fetch;
  const calls: Array<{ url: string; symbol: string; body: unknown }> = [];
  globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const symbol = headers["FFI-Symbol"] ?? "";
    calls.push({
      url: String(input),
      symbol,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    });
    const payload = symbol === "format_list"
      ? {
        code: 200,
        data: {
          formats: [{
            kind: "image",
            label: "图片",
            preview: "image",
            extensions: ["png"],
            mimes: ["image/png"],
          }],
          total: 1,
        },
        msg: "success",
      }
      : {
        code: 200,
        data: {
          uuid: "u1",
          name: "字体 A",
          format: "font",
          label: "字体",
          preview: "font",
          ext: "woff2",
          mime: "font/woff2",
          size: 23184,
          url: "/assets/u1.woff2",
          supported: true,
        },
        msg: "success",
      };
    return Promise.resolve(
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
  }) as typeof fetch;

  try {
    const preview = await getMaterialFilePreview("u1");
    assertEquals(calls[0].url, "/material_lib");
    assertEquals(calls[0].symbol, "file_preview");
    assertEquals(calls[0].body, { uuid: "u1" });
    assertEquals(preview?.url, "/assets/u1.woff2");
    assertEquals(preview?.preview, "font");

    const formats = await getMaterialFormatList();
    assertEquals(calls[1].symbol, "format_list");
    assertEquals(formats.length, 1);
    assertEquals(formats[0].kind, "image");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
