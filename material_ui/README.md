# material_ui

Piksel 的素材库界面，`web` 包，包名 `material`，当前版本 **1.0.21**。

## 作用

- 素材文件、类型、版本的浏览与创建
- 标签与滚动加载
- 通过 `material_lib` 访问素材能力
- 素材卡片只保留删除图标按钮（不显示文字，悬停提示）；点击卡片主体打开预览与编辑抽屉：
  图片 / SVG 直接展示，字体用 `FontFace` 加载并可调整预览文字与字号，视频 / 音频内嵌播放；
  不在规范内的格式给出提示并可新窗口打开；预览下方可直接编辑名称与详细介绍并保存
- 素材格式规范（与 `material_lib` `format_list` 一致）：图片（`png` `jpg` `jpeg`
  `gif` `webp` `bmp` `ico`）、SVG 矢量、字体（`ttf` `otf` `woff` `woff2`）、
  视频（`mp4` `webm` `mov` `m4v`）、音频（`mp3` `wav` `ogg` `m4a` `flac`）

## 产物

`dytes.json` 的 `exports`：

| 文件 | 说明 |
| --- | --- |
| `material.js` | 页面脚本（`assets/material_app_1_0_21.js`） |
| `setup.json` | 安装 / 更新时执行的路由初始化请求 |

依赖：`material_lib 1.0.11`、`info_lib 0.1.8`；前端样式与模板：`stylesheet 1.2.18`、`icons 0.1.3`、`@funxdata/template ^0.2.3`。

## 开发

```bash
deno task view     # 本地预览
deno task pack     # 打包
```

## 文档

- [src/apis/material.md](src/apis/material.md) —— 素材文件、类型、版本的数据结构与预览接口
