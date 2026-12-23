# device_ui

Piksel 的设备管理界面，`web` 包，包名 `device`，当前版本 **1.0.3**。

## 作用

- 设备列表与分页加载（`device_lib` `device_list`）
- 设备卡片操作按钮仅显示图标，鼠标悬停显示「管理 / 编辑 / 删除」提示文字
- 设备绑定 / 创建与编辑（`device_create` / `device_update`）；编辑时经 `device_get` 的
  `reveal_password: true` 回填密码，密码框右侧按钮可切换显示 / 隐藏明文
- 设备删除（默认软删除，`device_delete`）
- 按关键词查找设备（名称 / IP / 型号 / 品牌 / 序列号等）
- 按 `device_type` 分类筛选（打印机 / 电脑 / 服务器 / 网络设备 / 其他）
- 点击「管理」跳转 AI 对话页：已存在设备对话直接复用（`info_lib` 持久化绑定，标题被改也能匹配），否则带 `autoSend` 新建设备对话
- 设备对话携带 `device=<设备uuid>`，由 chat_ui 通过 `device_ops` 的 `ssh_exec` 在真实设备上执行命令

## 产物

`dytes.json` 的 `exports`：

| 文件 | 说明 |
| --- | --- |
| `device.js` | 页面脚本（`assets/device_app_1_0_3.js`） |
| `setup.json` | 安装 / 更新时执行的路由与建表初始化请求 |

依赖：`device_lib 0.1.1`、`info_lib 0.1.9`、`chatllm 0.2.13`；
前端样式与模板：`stylesheet 1.2.18`、`icons 0.1.3`、`@funxdata/template ^0.2.3`、
`@funxdata/webdx 1.1.11`。

## 开发

```bash
deno task view     # 本地预览
deno task pack     # 打包（入口 src/app.ts）
deno test test/    # 单元测试（mock fetch / chatllm）
```

## 文档

- [src/apis/device.md](src/apis/device.md) —— 设备字段、接口与错误码
