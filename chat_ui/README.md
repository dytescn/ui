# chat_ui

Piksel 的 AI 对话界面，`web` 包，包名 `chat_ui`，当前版本 **1.0.51**。

## 作用

- 会话列表、搜索、置顶 / 归档（顶栏归档按钮位于标签按钮右侧，点击切换归档状态）
- 会话标签：顶栏为当前对话添加 / 移除标签、创建新标签（`chatllm` 的 `dialogue_tag` / `dialogue_tag_rel` 表）
- 异步对话任务与实时处理过程：发送后由 `chatllm` 后台线程执行（`post_task_start`），界面逐步展示思考 / 插件调用 / 生成回复等步骤；**处理过程卡片与最终助手消息统一使用同一套「处理流程」结构与样式，完成后原地替换为最终消息（不整页重载、保持展开状态与滚动位置），减少页面跳动**（`post_task_status` 轮询 + WebSocket 订阅事件）
- 页面 / 会话切换不打断任务：重新进入对话时按 `dialogue_id` 恢复运行中任务的进度卡片与后续结果
- 有任务在执行时，在**侧栏对话列表**中对应会话条目的标题前显示闪烁圆点提醒
- 新对话欢迎区「可用组件」：列出对话方向（打印文件、制作一张图片等），点击快速创建对应对话
- 会话切换为页内局部刷新：只更新侧栏高亮、顶栏、消息区和输入区上下文（点击会话 / 新建对话 / 前进后退不整页重载）
- 消息分页、Markdown 渲染（代码块语言头与复制）、附件
- 对话流程展示：chatllm 的 `think → plugins → reply` 阶段与插件调用摘要通过 `chat_detail` 的 `flow` 字段返回，在助手消息上方折叠展示
- 对话内容显示参数规范见 [src/apis/chat.md](src/apis/chat.md)：助手消息优先 `content_html`，否则按 Markdown 渲染 `content`；`content` 为插件/模型 JSON 信封（`data.outputs` / `outputs`）时只展示 `outputs` 文本（`normalizeAssistantContent`）；用户消息展示 `display_prompt` 文本（隐藏设备上下文）；`flow` 仅用于折叠流程面板
- 设备管理对话：携带设备上下文，把模型输出的命令通过 `device_ops` 的 `ssh_exec` 在真实设备上执行并回传结果；执行过程与历史结果统一展示为工具卡片，设备上下文只显示用户需求；关机 / 重启 / 删除 / 停服务等高风险命令执行前二次确认
- 通过 WebSocket `/soket` 调用 `chatllm`，不直接读写数据库

页面结构使用 `@funxdata/template` 的 `chattpl`，消息、composer、header、sidebar
通过 template slots 注入；业务模板集中在 `src/templates.ts`。

## 产物

`dytes.json` 的 `exports`：

| 文件 | 说明 |
| --- | --- |
| `chat.js` | 页面脚本（`assets/chat_ui_app_1_0_51.js`） |
| `setup.json` | 安装 / 更新时执行的路由初始化请求 |

依赖：`chatllm 0.2.19`、`info_lib 0.1.8`、`ostfil 0.1.7`、`sysinfo 0.1.5`；前端样式与模板：`stylesheet 1.2.26`、`icons 0.1.7`、`@funxdata/template ^0.2.3`。设备管理对话通过 `device_ops` 插件的 `/device_ops` (`ssh_exec`) 执行远程命令。基础样式 `/stylesheet/funxui.css`、`/icons/ic.css` 由 `index.html` 引入；chat 专属 `/stylesheet/funxchat.css` 由 `/chat` 路由的 `loadLinks` 加载。

## 开发

```bash
deno task view     # 本地预览
deno task pack     # 打包
```

## 文档

- [src/apis/info.md](src/apis/info.md) —— 运行时 API 与 `chatllm` 符号映射
- [src/apis/chat.md](src/apis/chat.md) —— 会话 / 消息 / 预设的数据结构与数据流
- [todo/01-socket-followup.md](todo/01-socket-followup.md) —— socket 化后续任务
- [todo/02-assistant-ui-lightweight.md](todo/02-assistant-ui-lightweight.md) —— 界面轻量化与样式治理
