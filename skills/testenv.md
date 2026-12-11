# 测试环境规范

本文件约定 ui 仓库的测试分层、测试产物管理与排障流程。上游依据：dytes 仓库
`skills/testenv.md`（`../dytes/skills/testenv.md`）与
`docs/commands/test.md`（`../dytes/docs/commands/test.md`），按 ui 仓库
`web` 包的实际运行方式落地。

## 1. 测试分层

| 层次 | 命令 | 说明 |
| --- | --- | --- |
| 类型检查 | `deno check src/app.ts` | 多页面包逐个检查入口（`src/project.ts` 等） |
| 单元测试 | `deno test test/` 或 `deno test tests/` | mock `fetch` / `DxSocket`，不访问网络与宿主 |
| 集成测试 | `deno test --allow-net test/` | 需要本机 cyctron 与对应 `*_lib` 已安装 |
| 构建 | `deno task pack` | 生成 `assets/` 产物，供 `exports` 引用 |
| 清单校验 | `dytes check` | 离线校验 `dytes.json` 与导出文件 |
| 安装演练 | `dytes test` | 下载依赖到 `.dytes/env/`，演练安装布局 |
| 本地预览 | `deno task view` | 在 toolkit / cyctron 宿主中预览页面 |

发布前至少通过：`deno task pack` + `dytes check` + `dytes test` +
`dytes publish --dry-run`，并运行本次改动相关的单元测试。
需要宿主能力的集成测试按改动范围补充，失败时优先确认宿主与依赖版本。

## 2. 测试目录 `.dytes/`

本地安装演练与依赖环境统一放在子项目目录下的 `.dytes/`：

```text
.dytes/
├── env/                         # 测试依赖环境（每次 test 重建）
│   ├── dytes.json               # 合并后的测试依赖清单
│   ├── dytes.lock               # 依赖安装记录
│   ├── libary/                  # sys / core 依赖
│   ├── web/<name>/              # web 依赖
│   └── ...
└── run-<pid>/
    └── dytes-test-<时间戳>/     # 当前包的安装演练目录
```

- `.dytes/` 不存在时由 `dytes test` 自动创建，并把 `.dytes/` 追加到该子项目
  的 `.gitignore`；根 `.gitignore` 目前没有该规则，以子项目文件为准。
- `.dytes/env/` 每次执行前清空重建；演练目录默认结束即删，`--keep` 保留。
- `.dytes/` 是生成目录，可随时整体删除，不得提交；根 `.gitignore` 与各子项目
  `.gitignore` 均已包含 `.dytes/`，`env/`、`run-*/` 等全部内容都不会进入版本库。
- `--work-dir` 必须位于 `.dytes/` 内（相对路径，或确实位于 `.dytes/` 内的
  绝对路径），不能包含 `..`。

## 3. 测试依赖 `test-dependency`

仅测试需要、且不属于正式依赖的包，写在子项目 `dytes.json` 的
`test-dependency` 中，按包类型分组：

```json
"test-dependency": {
  "sys": { "chatllm": "1.0.14", "info_lib": "0.1.3" },
  "web": { "stylesheet": "1.0.1" }
}
```

- 合并规则：并入 `dependencies-*`，同名条目以 `test-dependency` 为准。
- 当前包自身不下载，始终使用本地 `deno task pack` 产物；依赖按声明 semver
  从 S3 下载线上最新版本到 `.dytes/env/`。
- 任一依赖下载或安装失败即中止，不回退本地复制。
- 尚未声明 `test-dependency` 的包，`dytes test` 只会下载运行时依赖；
  仅测试用的库需要先补声明。

## 4. 环境隔离

- `DYTES_CONFIG` 指向 `.dytes/.../config.toml`，禁止读写用户真实配置目录
  （`%APPDATA%\dytes`、`~/.config/dytes`）。
- 清除外部环境变量：`DYTES_S3_*`、`DYTES_PLATFORM`、`PIKSEL_PLATFORM`，
  避免本机环境影响结果。
- 平台相关用例固定 `DYTES_PLATFORM=windows`，或按用例显式指定。
- 集成测试只能针对一次性宿主环境（复制的 Piksel 安装目录或专用 `.dytes/`
  演练目录），不得连接用户的正式安装、正式数据库或线上服务。
- 默认不访问网络；需要真实 S3 / 网络的分支必须显式标记并默认跳过。

## 5. 测试代码

- 测试统一放在子项目的 `test/` 或 `tests/`，不写入 `src/`；沿用所在子项目
  已有的目录与命名，新增自动化用例使用 `*.test.ts`。
- 现有部分 `test/*.ts` 是手工联调脚本（直接 `deno run`、打印结果），
  不作为 CI 门禁；需要纳入回归的用例应改写为 `Deno.test`。
- 单元测试必须 mock 外部调用，保持可重复、无网络：
  - HTTP：替换 `globalThis.fetch`，在 `finally` 中恢复原函数；
  - 断言请求 URL、方法、`FFI-Symbol` 与 body，并返回
    `{ code, data, msg }` 响应包；
  - WebSocket：mock `DxSocket`，不要连接真实 `/soket`。
- 集成测试直接调用 `src/apis/`，依赖 `127.0.0.1:44944` 的 cyctron 与对应库；
  测试数据使用带时间戳 / 随机后缀的 uuid，并在 `finally` 中清理，避免污染
  宿主数据库。
- 测试之间不要依赖执行顺序或共享可变状态；共享辅助代码放在测试目录内的
  `common.ts` 等文件中，不放进 `src/`。

示例（HTTP mock）：

```ts
const originalFetch = globalThis.fetch;
globalThis.fetch = (async (_input, init) => {
  const symbol = new Headers(init?.headers).get("FFI-Symbol");
  if (symbol !== "get_plugins") throw new Error(`unexpected symbol: ${symbol}`);
  return new Response(JSON.stringify({ code: 200, data: { list: [] }, msg: "success" }));
}) as typeof fetch;

try {
  // 调用 src/apis 下的函数并断言结果
} finally {
  globalThis.fetch = originalFetch;
}
```

## 6. 没有 S3 配置或网络不通时

`dytes test` 需要访问 S3 下载依赖，失败时先区分「凭据问题」和「网络问题」：

1. 检查凭据与端点：

   ```bash
   dytes config list
   ```

   本地默认不内置 S3 凭据；需要时：

   ```bash
   dytes config set s3.access_key
   dytes config set s3.secret_key
   ```

   或使用 `DYTES_S3_ACCESS_KEY` / `DYTES_S3_SECRET_KEY`。

2. 排除 CDN 缓存，用带时间戳的 URL 确认线上版本：

   ```bash
   curl -fsSL "https://packages.funxdata.com/webs/packages.json?t=$(date +%s)"
   ```

   刚发布的版本可能仍返回旧清单，不要用旧包判断新功能。

3. 只测本地逻辑时，使用 `.dytes/` 隔离目录与 `DYTES_CONFIG`，不依赖线上包。
4. 网络请求被拒绝但域名可解析时，检查 `hosts` 是否把 S3 / CDN 域名钉到了
   失效 IP（`C:\Windows\System32\drivers\etc\hosts`），修改前先备份。

## 7. 发布前检查

1. 同步 `dytes.json`、`deno.json`、`exports` 产物名与 `README.md` 的版本。
2. 执行 `deno task pack`，确认 `exports` 指向的 `assets/` 文件已生成。
3. 执行 `dytes check`、`dytes test`、`dytes publish --dry-run`，全部通过后再
   `dytes publish`。
4. CI 中 tag 使用 `<project>-v<version>`，与 `dytes.json` 版本严格一致；
   发布后可用 `dytes update --check --json` 在 Piksel 应用中确认线上版本。

## 8. 清理与不提交项

以下为本地产物，不提交：

```text
.dytes/
assets/ 下的构建产物
node_modules/
publish.exe / publish*
.reasonix/
```

`deno.lock` 目前各子项目处理不一致，按所在目录已有规则执行，不要为了统一
而批量删除或提交。需要重置本地环境时，删除对应 `.dytes/`、`assets/` 产物与
`node_modules/` 后重新执行 `deno task pack` 或 `dytes test`。

## 9. 相关 Skill

- [frontend-data-integration-testing.md](frontend-data-integration-testing.md)：
  数据结构、错误/空/单条/多条/分页与渲染的对接测试清单。
- [frontend-visual-acceptance-testing.md](frontend-visual-acceptance-testing.md)：
  人工视觉验收流程与用户 PASS/FAIL 反馈模板。
- [issue-routing.md](issue-routing.md)：
  视觉、模板、图标、数据调用、页面渲染问题的上游仓库分流规则。
