// src/apis/device.md
// device_ui 设备接口说明（对应 device_lib 0.1.1）。

## 调用方式

所有设备数据统一通过 cyctron HTTP 调用 `POST /device_lib`：

```text
Content-Type: application/libary
FFI-Symbol: device_list | device_get | device_create | device_update | device_delete | setup
```

响应外壳：`{ "code": 200, "data": ..., "msg": "success" }`。

## 接口

| 方法 | FFI-Symbol | 底层符号 | 作用 |
| --- | --- | --- | --- |
| `listDevices` | `device_list` | `post_device_list` | 分页列表（关键词 / 分类 / 精确字段过滤 / 排序） |
| `getDevice` | `device_get` | `post_device_get` | 获取单个设备（可传 `reveal_password: true` 取明文密码） |
| `createDevice` | `device_create` | `post_device_create` | 新增设备（绑定） |
| `updateDevice` | `device_update` | `post_device_update` | 修改设备 |
| `deleteDevice` | `device_delete` | `post_device_delete` | 删除设备（默认软删除，`hard: true` 物理删除） |

## 设备字段

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | integer | 自增主键（只读） |
| `uuid` | string | 唯一业务键，省略时自动生成 |
| `name` | string | 设备名称，必填（创建时） |
| `device_type` | string | 分类：`printer` / `computer` / `server` / `network` / `other` |
| `model` | string | 型号 |
| `brand` | string | 品牌 |
| `serial_number` | string | 序列号 |
| `ip` | string | IP 或主机名（不能含空白） |
| `port` | integer | 端口 `0–65535`，`0` 表示未设置 |
| `protocol` | string | 协议（`tcp` / `http` / `https` / `snmp` 等） |
| `account` | string | 登录账号 |
| `password` | string | 登录密码；读取时默认非空返回 `"****"`，`device_get` 传 `reveal_password: true` 返回明文 |
| `location` | string | 位置 |
| `description` | string | 描述 |
| `status` | integer | `1` 启用 / `0` 停用 |
| `remark` | string | 备注 |
| `created_at` / `updated_at` | string | 创建 / 更新时间（只读） |
| `deleted_at` | string \| null | 软删除时间（只读） |

## 列表请求

`listDevices(params)` 支持以下字段（空字符串与 `undefined` 不会发送）：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `page` / `page_size` | integer | 默认 `1` / `20`，`page_size` 上限 `200` |
| `keyword` | string | 在名称 / 类型 / 型号 / 品牌 / 序列号 / IP / 账号 / 位置 / 描述模糊匹配 |
| `device_type` / `model` / `brand` / `ip` / `protocol` / `account` | string | 精确过滤 |
| `status` | integer | `0` / `1` |
| `include_deleted` | boolean | 默认 `false` |
| `order` | string | 字段白名单内排序，默认 `id DESC` |

响应 `data`：`{ "list": [], "page": 1, "page_size": 20, "total": 0 }`。

## 删除

- 默认软删除：写入 `deleted_at`，列表 / 详情不再返回；
- `hard: true` 物理删除，不可恢复。

## 错误码

| code | 含义 |
| --- | --- |
| `200` | 成功 |
| `400100` / `400101` / `400102` | 入参为空 / 非 UTF-8 / JSON 或类型错误 |
| `400103` | 必填字段为空（`name`）或没有可更新字段 |
| `400104` | 非法参数（未知字段、非法 `port` / `status` / `order`、缺 `id`/`uuid`） |
| `404100` | 设备不存在 |
| `409100` | 唯一键冲突（`uuid` 已存在） |
| `500100` / `500101` / `500102` | database 异常 / SQL 失败 / 输出超 1 MB |
| `500201` | 表不存在（`NEED_SETUP:`，需执行安装期 `setup.json`） |

## 设备对话

- 设备与对话的绑定保存在 `info_lib` setting：`device_chat_<设备uuid>`（`-` 替换为 `_`）→ 对话 uuid；
- 点击「管理」优先使用绑定（校验对话仍存在），其次按标题 `设备 <uuid前8位>·<设备名>`（截断 30 字）匹配，最后扫描最近对话首条消息中的设备 uuid（兼容标题被改过的旧对话）；
- 找到已有对话：跳转 `/chat?uid=<对话id>&device=<设备uuid>&title=<设备标题>`；
- 未找到：跳转 `/chat?device=<设备uuid>&title=<设备标题>&autoSend=<设备管理消息>`，由 chat_ui 创建对话并写入绑定；
- chat_ui 在设备对话中通过 `device_ops` 插件的 `ssh_exec` 在真实设备上执行命令，高风险命令执行前需要用户确认。
