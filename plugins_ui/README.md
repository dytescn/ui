# plugins_ui

Piksel 的插件管理界面，`web` 包，包名 `plugins`，当前版本 **1.0.43**。

## 作用

- 插件列表、按 `plugins_type` 聚合的分类与标签
- 插件详情、启用状态与安装状态展示
- 插件与设计软件均可直接安装 / 更新 / 卸载：调用 `plugin_lib.install_package`（`type` 为 `design_plugins` 或 `design_soft`）/ `plugin_lib.uninstall_plugin`，由 dytes 下载、校验并登记

## 产物

`dytes.json` 的 `exports`：

| 文件 | 说明 |
| --- | --- |
| `plugins.js` | 页面脚本（`assets/plugins_app_1_0_43.js`） |
| `setup.json` | 安装 / 更新时执行的路由初始化请求 |

依赖：`plugin_lib 1.1.13`；前端样式与模板：`stylesheet 1.2.26`、`icons 0.1.8`、`@funxdata/template ^0.4.1`。

## 开发

```bash
deno task view     # 本地预览
deno task pack     # 打包（入口 src/app.ts）
```

## 文档

- [src/apis/plugins.md](src/apis/plugins.md) —— 插件、分类、版本、配置的数据结构
- [todo/ui-upgrade.md](todo/ui-upgrade.md) —— 依赖映射与打包入口待办
