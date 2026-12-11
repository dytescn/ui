# 2026-12-11 框架对接扫描

> 扫描范围：`chat_ui`、`init_ui`、`material_ui`、`plugins_ui`、`setting_ui`、`workspace_ui`。
> 依赖版本：`@funxdata/pages@0.0.38`、`@funxdata/template@0.1.20`、
> `stylesheet 1.2.8`、`icons 0.1.2`、`@funxdata/webdx@1.1.11`。
> 文档依据：各上游仓库 `docs/` 与当前源码。

## 1. 本仓库侧结果

| 检查项 | 结果 |
| --- | --- |
| `deno check src`（6 个包） | 通过 |
| `deno task pack`（6 个包） | 通过 |
| `dytes check`（6 个包） | 通过 |
| 版本 / `deno.json` / exports 产物名 | 一致 |
| setup.json 路由图标 | 全部存在于 icons 包 |
| setup.json 路由 URL | 与 exports 文件名一致 |
| 模板 `include()` 注册 | 全部可解析 |
| `icon-*` 引用扫描 | 无缺失（25 个引用） |
| 旧 `ic-*` 残留 | 无 |
| `src/view/` 目录 | 已移除 |

遗留 lint 仅为历史 `no-explicit-any`（chat_ui 4、init_ui 2、material_ui 12、
setting_ui 1、workspace_ui 25），没有其它 lint 规则问题。

## 2. 框架问题与上游 issue

### 2.1 stylesheet

- **问题**：`@funxdata/template@0.1.19` 的 `tpl_media_card` 在
  `actionsLayout: "inline"` 时输出 `.tpl-card-tools-inline`，但 stylesheet
  1.2.6 / 1.2.7 没有对应样式；非 material 页面会退回绝对定位的圆形图标按钮，
  文字按钮被裁切/错位。
- **上游 issue**：[funxdata/stylesheet#35](https://github.com/funxdata/stylesheet/issues/35)
- **本仓库处理**：material 页面依赖 `[data-page=material]` 的局部覆盖；
  plugins 继续使用默认 dropdown，避免受影响。

### 2.2 icons

- **问题**：CDN `webs/icons/0.1.1` 与 `0.1.2` 的 `ic.css` 返回
  `application/octet-stream`，浏览器不应用样式；0.1.0 正常。
- **上游 issue**：[funxdata/icons#2](https://github.com/funxdata/icons/issues/2)
  （2026-12-11 复核仍未修复，已重新打开）
- **本仓库处理**：所有包使用 dytes 本地安装的 `/icons/ic.css`，不受 CDN
  Content-Type 影响。

### 2.3 template

[funxdata/template#21](https://github.com/funxdata/template/issues/21)
已在 **0.1.20** 修复并关闭：

- `uicomps` 已导出 `tpl_page` / `tpl_page_body` / `tpl_page_section`；
- `tpl_add_card` 的 `id` 已改为原始输出，不再变成 `id=&quot;...&quot;`。

本仓库已升级到 `@funxdata/template@^0.1.20`，重新构建与 `dytes test` 均通过。

### 2.4 webdx

已提交：

- [funxdata/webdx#1](https://github.com/funxdata/webdx/issues/1)
  `DxSocket.call` 缺少取消/断线重试与 `timeoutMs` 校验；
- [funxdata/webdx#2](https://github.com/funxdata/webdx/issues/2)
  pending/绑定生命周期缺少上限与多实例隔离；
- [funxdata/webdx#3](https://github.com/funxdata/webdx/issues/3)
  `DxHttp` / `DxSSE` 参数、错误与文档一致性问题。

本仓库已将 `@funxdata/webdx` 从 `^1.1.8` 升级到 `^1.1.11`。1.1.11 已加入
Socket `AbortSignal`、`timeoutMs` 校验、`maxPendingCalls`、bind ack，以及
HTTP `params` + fragment 修复；断线自动重试、多实例隔离等剩余项继续按
#1–#3 跟踪。升级后 `deno check`、`deno task pack`、`dytes test` 均通过。

### 2.5 pages

本次未发现可复现的 pages 框架缺陷；路由注册、`loadjs`、`TplToHtml`
渲染路径均正常。

## 3. 已知非框架问题

| 问题 | 说明 / 跟踪 |
| --- | --- |
| `dytes test` web init 校验失败 | **已修复**：dytes 0.2.34 修复 [dytescn/dytes#44](https://github.com/dytescn/dytes/issues/44)；6 个包复测全部通过 |
| checksums 跨平台合并 | **已修复**：dytes 0.2.35 修复 [dytescn/dytes#43](https://github.com/dytescn/dytes/issues/43)；6 个包重新发布后 checksums 均为无前缀且与对象一致 |
| `deno task view` 不自动提供 `/pages`、`/stylesheet`、`/icons` | 本地预览限制；需从 `.dytes/env/web/` 临时提供，生产由 dytes 安装 |

## 4. 结论

本仓库代码、清单、版本与模板注册当前一致，未发现新的业务侧阻塞问题。
`dytes test` 已随 dytes 0.2.34 恢复；template 0.1.20 已关闭 #21；webdx 1.1.11
已修复主要 Socket/HTTP 项；dytes 0.2.35 已关闭 #43，并在 2026-12-12 用
Action v0.2.35 重新发布全部 6 个包。icons 与 stylesheet 的剩余视觉/资源问题
仍在上游跟踪。
