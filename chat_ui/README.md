# chat_ui

Piksel 的 AI 对话界面，`web` 包，包名 `chat_ui`，当前版本 **1.0.37**。

## 作用

- 会话列表、搜索、置顶 / 归档
- 消息分页、Markdown 渲染、附件
- 设备管理对话：携带设备上下文，把模型输出的命令通过 `device_ops` 的 `ssh_exec` 在真实设备上执行并回传结果；关机 / 重启 / 删除 / 停服务等高风险命令执行前二次确认
- 通过 WebSocket `/soket` 调用 `chatllm`，不直接读写数据库

页面结构使用 `@funxdata/template` 的 `chattpl`，消息、composer、header、sidebar
通过 template slots 注入；业务模板集中在 `src/templates.ts`。

## 产物

`dytes.json` 的 `exports`：

| 文件 | 说明 |
| --- | --- |
| `chat.js` | 页面脚本（`assets/chat_ui_app_1_0_37.js`） |
| `setup.json` | 安装 / 更新时执行的路由初始化请求 |

依赖：`chatllm 0.2.12`、`info_lib 0.1.8`、`ostfil 0.1.7`、`sysinfo 0.1.5`；前端样式与模板：`stylesheet 1.2.15`、`icons 0.1.3`、`@funxdata/template 0.2.0`。设备管理对话通过 `device_ops` 插件的 `/device_ops` (`ssh_exec`) 执行远程命令。基础样式 `/stylesheet/funxui.css`、`/icons/ic.css` 由 `index.html` 引入；chat 专属 `/stylesheet/funxchat.css` 由 `/chat` 路由的 `loadLinks` 加载。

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
