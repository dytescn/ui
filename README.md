# ui

Piksel 的 Web 界面包集合。7 个子项目统一在本仓库维护，各自是可独立安装、更新的
`web` 类型包（`dytes.json`），发布后位于 Piksel 的 `web/<name>/`。

## 子项目

| 目录 | 包名 | 版本 | 作用 | 主要依赖 |
| --- | --- | --- | --- | --- |
| [chat_ui](chat_ui/README.md) | `chat_ui` | 1.0.41 | AI 对话界面：会话、消息、附件、模型调用 | `chatllm`、`info_lib` |
| [device_ui](device_ui/README.md) | `device` | 1.0.3 | 设备管理：设备列表、绑定、删除、查找、分类与管理对话 | `device_lib`、`info_lib`、`chatllm` |
| [init_ui](init_ui/README.md) | `init` | 1.0.38 | 首次启动与初始化：路由、侧边栏、设计软件选择 | `info_lib`、`pages`、`stylesheet` |
| [material_ui](material_ui/README.md) | `material` | 1.0.21 | 素材库：素材文件、类型、版本、标签 | `material_lib`、`info_lib` |
| [plugins_ui](plugins_ui/README.md) | `plugins` | 1.0.25 | 插件管理：列表、分类、安装与更新 | `plugin_lib` |
| [setting_ui](setting_ui/README.md) | `setting` | 1.0.26 | 系统与设计设置 | `info_lib` |
| [workspace_ui](workspace_ui/README.md) | `workspace` | 1.0.22 | 工作区 / 项目：项目、版本、设计文件 | `workspace_lib`、`info_lib` |

版本以各目录下的 `dytes.json` 为准。

> 全部子项目统一新增前端样式与模板依赖：`stylesheet 1.2.18`、`icons 0.1.3~0.1.5`、
> `@funxdata/template ^0.2.3`。页面样式从 dytes 安装目录引用
> `/stylesheet/funxui.css`、`/icons/ic.css`（chat 额外引入 `/stylesheet/funxchat.css`）。

## 目录结构

```text
ui/
├── chat_ui/          # 对话界面
├── device_ui/        # 设备管理
├── init_ui/          # 初始化与路由
├── material_ui/      # 素材库
├── plugins_ui/       # 插件管理
├── setting_ui/       # 设置
├── workspace_ui/     # 工作区 / 项目
└── README.md
```

每个子项目结构一致：

```text
<project>/
├── index.html        # 入口页面
├── deno.json         # Deno 任务与依赖映射
├── dytes.json        # 包清单（名称、版本、exports、init）
├── src/
│   ├── app.ts        # 应用入口
│   ├── setup.json    # 安装 / 更新时执行的 init 请求
│   ├── templates.ts  # @funxdata/template 注册表 + 项目内页面模板
│   ├── apis/         # 能力调用封装（含 *.md 接口说明）
│   └── rout/ route/  # 路由与事件
├── todo/             # 子项目待办（部分项目）
└── test/ tests/      # 前端测试
```

> 2026-12-10 起，7 个子项目都已把原 `src/view/` 中的业务模板并入 `src/templates.ts`，
> 不再保留 `view/` 目录。chat_ui 的页面入口使用 `@funxdata/template` 的 `chattpl`，
> 消息、composer、header、sidebar 通过 template slots 注入。
>
> 2026-12-21 起，7 个子项目升级到 `@funxdata/template ^0.2.3` 并按
> `funxdata/template` 的 `docs/template/migration.md` 完成迁移：整页模板改用
> `material_tpl` / `project_tpl` / `workspace_tpl` / `setting_tpl` / `chattpl`，
> 模板注册统一使用 `@funxdata/template/templates` 的 `registerTemplateSet`，
> 抽屉改用 `tpl_drawer`（原生 `<dialog>`），提示/确认/表单对话框改用 `openDialog()`。

## 开发

前置：Deno 2.x；使用 Tailwind 的项目还需要 Node.js 20+。

```bash
cd <project>

deno task view     # 本地预览
deno task pack     # 打包产物到 assets/
deno task screen   # 在 screen 宿主中运行
```

> `@funxdata/template` 0.1.19 为 2026-12-09 发布，可能被 Deno 24 小时最低依赖年龄
> 策略拦截；各项目的 `view` / `pack` 任务已带 `--min-dep-age 0`，首次安装无需额外参数。

构建后，`assets/` 中的文件由 `dytes.json` 的 `exports` 映射为分发文件名，
`src/setup.json` 由 dytes 在安装 / 更新时通过 libary FFI 直接执行
（`library` / `symbol` / `body`），不再经过 cyctron HTTP。

> 各项目的 `deno.json` 存在映射与入口差异，待处理项分别记录在各自的
> `todo/ui-upgrade.md`；打包前先按待办确认 `@funxdata/toolkit` 映射与 `pack` 入口。

## 发布

统一使用 `dytes publish`，不再使用旧的 `publish.exe`：

```bash
cd <project>
deno task pack
dytes check               # 校验清单与导出文件
dytes publish --dry-run   # 预览
dytes publish             # 上传并更新 packages.json
```

GitHub Actions 使用 [.github/workflows/release.yml](.github/workflows/release.yml)：
通过 `uses: dytescn/dytes@v0.2.35` 依次调用 `dytes check` /
`dytes publish --dry-run` / `dytes publish`。Action 会按自身 tag 下载对应
release 资产并内置 S3 凭据，无需在 workflow 里手工下载二进制。

发布 tag 使用子项目目录名，例如 `chat_ui-v1.0.18`、`setting_ui-v1.0.14`
（不是包名 `setting`）。

发布导出文件必须保持 LF 行尾（仓库根目录 `.gitattributes` 已固定为
`* text=auto eol=lf`）。`dytes publish` 上传的是工作区文件本身，并把
size / SHA-256 写入远端清单；Windows 的 CRLF 检出会造成对象与清单
checksums 不一致（dytescn/ui#1、dytescn/ui#2）。`release.yml` 的
`Verify export files` 步骤会在发布前拦截 CRLF 与非法 `setup.json`。

> dytes Action v0.2.35 内置 S3 凭据，默认无需额外配置；
> 如需使用独立凭据，可在仓库 Secrets 配置 `DYTES_S3_*` 并在 Publish 步骤传入 `env`。

## 文档

- 子项目说明：各目录下的 `README.md`
- 接口与数据结构：`<project>/src/apis/*.md`
- 子项目待办：`<project>/todo/*.md`
- 对话侧重点：
  - [chat_ui/todo/01-socket-followup.md](chat_ui/todo/01-socket-followup.md) —— 对话 socket 化后续
  - [chat_ui/todo/02-assistant-ui-lightweight.md](chat_ui/todo/02-assistant-ui-lightweight.md) —— 界面轻量化与 Tailwind 治理

## 约定

- 子项目不再各自保留 `.git`，统一在本仓库提交；
- `node_modules/`、`publish.exe`、`assets/` 构建产物不提交（见各级 `.gitignore`）；
- 修改包版本时同步更新 `dytes.json` 与 `deno.json`，保证 `exports` 产物名一致；
- 跨仓库协议（HTTP 路径、FFI 符号、`dytes.json` 字段）以 Piksel 体系文档为准。
