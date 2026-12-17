# 设备管理对话接口（device_chat）

`chat_ui` 在设备对话中的辅助能力：设备上下文、设备 ↔ 对话绑定、`device_ops` SSH 执行。

## 调用端点

| 调用 | 方式 | 说明 |
| --- | --- | --- |
| `/device_lib` `device_get` | HTTP `application/libary` | 按 `device_uuid` 读取设备信息（密码掩码为 `****`） |
| `/device_ops` `ssh_exec` | HTTP `application/libary` | 按 `device_uuid` 读取设备库凭据，通过 SSH 在真实设备执行 `commands` |
| `/info_lib` `info_get` / `info_post` / `info_update` / `info_list` | HTTP `application/libary` | 保存 / 查询 `device_chat_<uuid>` 对话绑定 |

## 设备对话判定

- 优先级：URL 参数 `device=<设备uuid>`；
- 侧边栏直接打开已有对话（无 `device` 参数）时，用 `info_list` 按 `device_chat_` 前缀反查绑定。

## 消息发送与执行闭环

1. 发送前通过 `buildDevicePrompt` 附加设备信息与规则（命令按目标设备 shell 语法书写，放在 ` ```bash ` 代码块）；
2. 从模型回复提取 `bash` / `sh` / `shell` 代码块；
3. 调用 `/device_ops` `ssh_exec` 执行，最多 3 轮把执行结果回传模型；
4. 高风险命令（关机 / 重启 / 删除 / 停服务等，`isDangerousCommand`）执行前通过确认对话框让用户确认。

## 绑定键

- `info_lib` setting key：`device_chat_<设备uuid 中的 - 替换为 _>`；
- value：对话 uuid；`title`：`设备对话 <uuid 前 8 位>`。
