# 2026-12-11 框架对接扫描

> 扫描范围：`chat_ui`、`init_ui`、`material_ui`、`plugins_ui`、`setting_ui`、`workspace_ui`。
> 依赖版本：`@funxdata/pages@0.0.38`、`@funxdata/template@0.1.19`、
> `stylesheet 1.2.6`、`icons 0.1.2`、`@funxdata/webdx@1.1.10`。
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
- **本仓库处理**：所有包使用 dytes 本地安装的 `/icons/ic.css`，不受 CDN
  Content-Type 影响。

### 2.3 template

已通过 [funxdata/template#21](https://github.com/funxdata/template/issues/21)
跟踪并在 0.1.19 验证：

- `tpl_page` / `tpl_page_body` / `tpl_page_section` 未从 `uicomps` 导出；
- `tpl_add_card` 的 `id` 被 `<%=` 转义为 `id=&quot;...&quot;`。

当前本仓库未使用 `tpl_add_card` 的 `id`，页面骨架使用可用的模板组件；
上游修复后再切换。

### 2.4 webdx

已提交：

- [funxdata/webdx#1](https://github.com/funxdata/webdx/issues/1)
  `DxSocket.call` 缺少取消/断线重试与 `timeoutMs` 校验；
- [funxdata/webdx#2](https://github.com/funxdata/webdx/issues/2)
  pending/绑定生命周期缺少上限与多实例隔离；
- [funxdata/webdx#3](https://github.com/funxdata/webdx/issues/3)
  `DxHttp` / `DxSSE` 参数、错误与文档一致性问题。

本仓库已将 `@funxdata/webdx` 从 `^1.1.8` 升级到 `^1.1.10`：1.1.10 已修复
HTTP 外部 `AbortSignal`，其余条目继续按 #1–#3 跟踪。升级后 `deno check` 与
`deno task pack` 均通过。

### 2.5 pages

本次未发现可复现的 pages 框架缺陷；路由注册、`loadjs`、`TplToHtml`
渲染路径均正常。

## 3. 已知非框架问题

| 问题 | 说明 / 跟踪 |
| --- | --- |
| `dytes test` 全部 web 包在 init 检查失败 | 上游 [dytescn/dytes#44](https://github.com/dytescn/dytes/issues/44)：`init: ["./setup.json"]` 被当成包内源文件 |
| checksums 跨平台合并 | 上游 [dytescn/dytes#43](https://github.com/dytescn/dytes/issues/43)；本仓库清单已改为无前缀 checksums |
| `deno task view` 不自动提供 `/pages`、`/stylesheet`、`/icons` | 本地预览限制；需从 `.dytes/env/web/` 临时提供，生产由 dytes 安装 |

## 4. 结论

本仓库代码、清单、版本与模板注册当前一致，未发现新的业务侧阻塞问题。
框架侧问题已按 `skills/issue-routing.md` 分流并提交上游；后续按上游修复
重新验证后，再移除本地兼容处理。
