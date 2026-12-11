# 代码规范

本文件记录 ui 仓库的目录、包与代码组织规范。上游依据：dytes 仓库
`skills/code.md`（`../dytes/skills/code.md`）与 `docs/dytes.md`
（`../dytes/docs/dytes.md`），按 ui 仓库 6 个 `web` 包的实际情况落地。

ui 是 Piksel 的 Web 界面包集合，每个子目录都是可独立安装、更新、发布的
`web` 类型包，运行在 cyctron 宿主（默认 `http://127.0.0.1:44944`）中。

## 1. 仓库边界

- 6 个子项目（`chat_ui`、`init_ui`、`material_ui`、`plugins_ui`、
  `setting_ui`、`workspace_ui`）各自保留 `dytes.json` / `deno.json`，
  不设独立 `.git`，统一在本仓库提交。
- 子项目之间不要使用相对路径互相导入；公共前端逻辑放在各自 `src/utils/`，
  需要跨包复用时发布为独立包，或使用 JSR 包依赖。
- 前端共享依赖统一使用 JSR `@funxdata/webdx@^1.1.8`（`dxsoket` / `dxhttp` /
  `dxsse`），仓库不再保留 `vendor/` 子模块。需要修改 webdx 时到上游
  `funxdata/webdx` 仓库提交并发版，再升级 JSR 版本。
- 构建产物（`assets/`）、`node_modules/`、`publish.exe` / `publish*`、
  `.dytes/`、`.reasonix/` 不提交；`deno.lock` 目前各包处理不一致
  （`init_ui` / `material_ui` / `plugins_ui` 已跟踪，其余忽略），
  不要把 `deno.lock` 作为发布门禁。
- 不再使用 `publish.exe`，发布统一走 `dytes publish`。

## 2. 目录与文件组织

每个子项目结构一致：

```text
<project>/
├── index.html          # 入口页面
├── deno.json           # Deno 任务与依赖映射
├── dytes.json          # 包清单（name / version / exports / init）
├── pack.ts             # 多页面包的统一打包入口（部分项目）
├── src/
│   ├── app.ts          # 单页应用入口
│   ├── <page>.ts       # 多页面入口（如 project.ts / setting.ts）
│   ├── setup.json      # 安装 / 更新时执行的 init 请求
│   ├── apis/           # 能力调用封装（含 *.md 接口说明）
│   ├── rout/ route/    # 路由、事件与状态
│   ├── view/           # 模板与视图
│   └── utils/          # 无副作用工具
├── test/ tests/        # 前端测试
└── todo/               # 子项目待办
```

- 单页包入口固定为 `src/app.ts`；多页面包在 `pack.ts` 中按入口逐个调用
  `@funxdata/toolkit/pack`，不要一个入口打包多个页面。
- `src/apis/` 只负责请求封装、参数与错误处理，返回业务数据；不直接操作 DOM。
- `src/view/` 只导出纯模板函数（模板字符串）；事件绑定、状态变更放在
  `src/rout/` 或 `src/route/`，由路由层统一委托。
- `src/utils/` 不得反向依赖 `view/` 或 `rout/`。
- `src/setup.json` 是安装期 init 请求，由 dytes 按 `library` / `symbol` 通过
  libary FFI 直接执行（不再走 cyctron HTTP），不是页面运行时逻辑；修改它必须
  同步 `dytes.json` 的 `init` 与 `exports`。格式见下：

  ```json
  {
    "version": 1,
    "requests": [
      {
        "library": "info_lib",
        "symbol": "router_post",
        "body": { "id": 1, "title": "AI", "path": "/chat" },
        "allow_error": true
      }
    ]
  }
  ```

  不要写 `url` / `method` / `headers` / `FFI-Symbol`；`symbol` 可不带 `post_`
  前缀，dytes 会先按原名、再按 `post_<symbol>` 查找导出。
- 现有测试目录并不统一（`chat_ui/tests/`、其余多为 `test/`）；沿用所在
  子项目的目录，新增测试不得写进 `src/`。

## 3. 包清单与版本

- 包类型固定为 `web`；`name`、`uuid`、`version`、`type` 必填。
- `exports` 把构建产物映射为分发文件名，目标名只能是文件名，不允许路径
  分隔符或 `..`；`init` 固定声明 `./setup.json`。
- 依赖写在 `dependencies-sys` / `dependencies-web`，版本使用 semver；
  仅测试需要的依赖写在 `test-dependency`（见 [testenv.md](testenv.md)）。
- `uuid` 一经发布不要更换，否则 dytes 无法按 `dytes.lock` 识别升级。
- 版本号必须同步维护：
  - `dytes.json` 的 `version`（发布与索引以此为准）；
  - `deno.json` 的 `version`；
  - `exports` 中产物名带的版本（如 `assets/chat_ui_app_1_0_18.js`）；
  - 子项目 `README.md` 的版本说明。
- 发布 tag 形如 `<project>-v<version>`（如 `chat_ui-v1.0.17`），
  `.github/workflows/release.yml` 会校验 tag 与 `dytes.json` 版本一致。
- 发布前先执行 `deno task pack`；`exports` 指向的源文件不存在时
  `dytes check` / `dytes publish --dry-run` 会直接失败。

## 4. 运行时接口

- HTTP 能力调用统一走 cyctron：`POST http://127.0.0.1:44944/<lib>`，
  请求头 `Content-Type: application/libary` 与 `FFI-Symbol: <symbol>`，
  响应形如 `{ "code": 200, "data": ..., "msg": "success" }`。
- 符号命名按 `<method>_<symbol>` 约定（如 `POST_get_plugins`），
  具体符号与数据结构以各子项目 `src/apis/*.md` 为准。
- `chat_ui` 的对话能力走 WebSocket `/soket`（`lib=chatllm`），
  不直接访问 `/database`；其它包通过各自 `*_lib` 读写数据。
- 库导出符号不带 `post_` 前缀时（如 `plugin_lib` 1.1.0 的 `get_plugins`），
  必须走 WebSocket `/soket` 按 symbol 直接调用；HTTP 通道会拼 `<method>_`
  前缀，导致 404。
- 前端不得保存或输出 S3 凭证、AppKey / AppToken 等敏感值；凭证只由
  dytes 配置或宿主环境提供。
- 宿主机地址与端口不要散落在模板或视图层，统一放在 `src/apis/` 的请求
  封装中；集成测试同样以 `127.0.0.1:44944` 为准。

## 5. 模板与样式

- 沿用现有纯模板字符串 + `TplToHtml` 的实现方式，不引入 React / Vue /
  assistant-ui 运行时。
- 使用 Tailwind 的包（`chat_ui`、`init_ui`、`setting_ui`、`workspace_ui`）
  必须通过 `deno task pack` 生成样式产物，不手改 `assets/` 下的 CSS。
- 生产页面不得加载 `@tailwindcss/browser`；只允许构建期按需生成。
- 主框架 CSS 是无层（unlayered）规则，会覆盖 Tailwind 的 `@layer`；
  `p-*` / `m-*` / 变量 / 断点存在同名冲突时，按
  `chat_ui/todo/02-assistant-ui-lightweight.md` 的前缀方案处理，
  不要假设 Tailwind 的间距或断点会生效。
- assistant 消息使用 chatllm 返回的 `content_html`；用户输入必须转义，
  不得把未消毒的 Markdown 直接插入 DOM。

## 6. 测试

测试分层、`.dytes/` 目录、依赖下载与隔离要求见
[testenv.md](testenv.md)。测试代码不写入 `src/`。

## 7. CI 与发布

- 发布 / CI 配置统一放在 `.github/workflows/`，禁止放在仓库根目录；
  根目录只保留构建与包清单相关文件。
- 一次发布只处理一个子项目：tag 推送按 `<project>-v<version>` 解析目录，
  手动触发通过 `workflow_dispatch` 的 `project` 输入指定。
- 发布顺序固定为：

  ```bash
  cd <project>
  deno task pack
  dytes check
  dytes test
  dytes publish --dry-run
  dytes publish
  ```

  `dytes publish` 先上传产物，再上传清单，最后更新
  `webs/packages.json`；不要手工修改线上索引。
- `release.yml` 使用 `actions/checkout@v4` + `denoland/setup-deno@v1`，
  并通过 `uses: dytescn/dytes@v0.2.35` 调用 `dytes check` /
  `dytes publish --dry-run` / `dytes publish`；Action 按自身 tag 下载对应
  release 资产，不要改为手工下载二进制或使用未打 tag 的 ref。
- 发布导出文件统一按 LF 检出（`.gitattributes` 的 `* text=auto eol=lf`）。
  `dytes publish` 原样上传工作区字节并把 size / SHA-256 写进远端清单，
  Windows 的 CRLF 检出会让对象与清单不一致（dytescn/ui#1、dytescn/ui#2）；
  `release.yml` 的 `Verify export files` 步骤会在发布前拒绝 CRLF 行尾、
  缺失的导出文件与格式非法的 `src/setup.json`。
- dytes Action v0.2.35 内置 S3 凭据，默认无需再传
  `DYTES_S3_*`；使用独立凭据时再通过 `env` 覆盖。
- 不要用同一个 job 跨平台发布；需要多平台产物时在对应平台分别构建发布。

## 8. 文档

- 每个子项目至少维护：`README.md`（作用、产物、依赖、开发命令）、
  `src/apis/*.md`（接口与数据结构）、`todo/*.md`（待办与升级记录）。
- 行为、接口或产物名变化时同步更新文档；根 README 的版本表可能滞后，
  以各目录 `dytes.json` 为准。
- 发现上游能力问题时按 [issue-routing.md](issue-routing.md) 分流：
  视觉/样式 → `funxdata/stylesheet`，页面结构/模板 → `funxdata/template`，
  图标 → `funxdata/icons`，数据调用 → `funxdata/webdx`，
  页面渲染/路由 → `funxdata/pages`，业务逻辑留在本仓库。
