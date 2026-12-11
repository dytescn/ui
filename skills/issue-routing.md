# Issue Routing

本文件约定 ui 仓库在前端开发、联调和验收中发现问题时，应该提交到哪个上游仓库。
目标是把问题放到真正维护该能力的仓库，避免在 `dytescn/ui` 里反复绕过或临时修补。

## 1. 分流表

| 问题类型 | 提交仓库 | 典型现象 |
| --- | --- | --- |
| 视觉显示、样式、布局、颜色、间距、响应式 | [`funxdata/stylesheet`](https://github.com/funxdata/stylesheet/issues) | 页面错位、间距不对、颜色/字号不统一、断点异常、`tpl-*`/`vg-*` 类缺失或样式冲突 |
| 页面结构、整页模板、组合组件、模板插槽缺失 | [`funxdata/template`](https://github.com/funxdata/template/issues) | 缺少页面骨架、卡片/列表/设置页模板、组件没有对应插槽、模板数据契约不足 |
| 图标缺失、图标类名错误、图标字体异常 | [`funxdata/icons`](https://github.com/funxdata/icons/issues) | `icon-*` 不存在、图标空白/错字、`ic.css` 字体加载失败、图标命名不符合 `icon-*` |
| 数据调用框架、HTTP/WebSocket 客户端、请求封装能力 | [`funxdata/webdx`](https://github.com/funxdata/webdx/issues) | 请求超时/取消/重试、Socket 连接与回调、存储、SSE、错误包装等框架能力问题 |
| 页面渲染框架、路由、模板引擎、页面生命周期 | [`funxdata/pages`](https://github.com/funxdata/pages/issues) | 路由匹配、`loadjs`、模板 include/编译、页面渲染时序、全局 `TplToHtml` 行为 |
| 本仓库业务逻辑、接口参数、页面数据映射 | 本仓库 `dytescn/ui` | 业务字段映射、页面交互逻辑、API 参数拼装、本包自己的 setup/route 数据 |

> 用户提到的 `funxdata/stylesheets` 对应实际仓库 `funxdata/stylesheet`（单数）。

## 2. 判断顺序

1. **先确认问题属于哪一层**：样式 / 结构 / 图标 / 数据调用 / 渲染框架 / 业务逻辑。
2. **优先检查现有依赖版本**：问题是否已在最新 `stylesheet` / `template` /
   `icons` / `webdx` / `pages` 中修复。
3. **能在业务侧用现有组件解决**：在 `dytescn/ui` 本地处理，不提交上游。
4. **属于共享能力缺失或框架缺陷**：按分流表提交到对应仓库，并在本仓库
   `docs/issues/` 或 `todo/` 中记录上游链接。
5. 提交 issue 时附上：
   - 复现页面/URL、视口、依赖版本；
   - 最小 HTML/模板片段或调用代码；
   - 期望结果与实际结果；
   - 截图或控制台/网络错误（如适用）。

## 3. 典型示例

| 现象 | 归属 |
| --- | --- |
| `.tpl-app-aside` 宽度/间距不对 | `funxdata/stylesheet` |
| 需要新增“带右侧操作的页头”模板 | `funxdata/template` |
| `icon-setting` 不存在或显示空白 | `funxdata/icons` |
| `DxSocket.call()` 不支持取消 | `funxdata/webdx` |
| `Tpl.renderString` 对某个模板语法解析错误 | `funxdata/pages` |
| 某个业务字段映射错、页面按钮逻辑错 | `dytescn/ui` |

## 4. 记录要求

- 每个上游 issue 在本仓库保留一条可追踪记录，至少包含：
  - 上游仓库与 issue 链接；
  - 影响的本仓库包；
  - 临时处理方式（如有）；
  - 上游修复后的验证结果。
- 上游修复并验证通过后，再删除临时兼容代码。
