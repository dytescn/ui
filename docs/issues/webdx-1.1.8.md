# webdx v1.1.8 问题清单（已提交到 funxdata/webdx）

> 分析对象：`vendor/webdx`（webdx v1.1.8，commit `543afda`）。
> 已核对 JSR `@funxdata/webdx@1.1.8`：与 vendor 仅行尾（CRLF/LF）不同，代码内容一致。
> 上游自身测试：`deno test --allow-net --allow-env tests/` → **158 passed / 0 failed / 1 ignored**。
> 本仓库已将依赖升级到 `@funxdata/webdx@^1.1.11`。1.1.11 已修复 Socket `AbortSignal`、`timeoutMs` 校验、`maxPendingCalls`、bind ack 与 HTTP fragment 拼接；其余条目继续跟踪。
>
> 已提交上游 issue：
> - [#1](https://github.com/funxdata/webdx/issues/1) Socket 取消/重试/超时参数
> - [#2](https://github.com/funxdata/webdx/issues/2) pending/绑定生命周期
> - [#3](https://github.com/funxdata/webdx/issues/3) HTTP/SSE 参数与文档一致性

## P1 · 影响调用可靠性

### 1. `DxSocket.call()` 不支持取消（AbortSignal）

- **依据**：`client/soket/types.ts` 的 `CallOptions` 只有 `timeoutMs`；
  `client/soket/dxsoket.ts` 的 `call()` 没有 `signal` 参数。
- **影响**：页面卸载、用户点击“停止生成”时，调用只能等到超时
  （默认 10s；chat_ui 的消息调用设置为 120s），期间无法释放 pending。
- **建议**：增加 `signal?: AbortSignal`；中止时从 `pendingCalls` 删除、清理
  定时器并 reject `AbortError`。对应上游 `todo/06-socket-call.md` 的 WC-02。

### 2. 断线时未完成的 `call` 直接 reject，没有重试策略

- **依据**：`client/soket/dxsoket.ts` 的 `handleClose()` 调用
  `rejectPendingCalls(new Error("Socket closed"))`。
- **影响**：网络短暂抖动就会让正在执行的 FFI 调用失败，即使随后重连成功；
  调用方必须自行实现重试。
- **建议**：提供可配置策略（`reject` / `retry` / `notify`），默认保持
  `reject`。对应 WC-04。

### 3. pending 调用没有数量上限

- **依据**：`pendingCalls` 是无上限的 `Map`；`id` 由 `callSeq + Date.now()`
  生成，唯一性没有问题，但没有背压。
- **影响**：服务端不响应时，超时窗口内可以无限堆积 pending 与定时器，
  高并发页面存在内存增长风险。
- **建议**：增加 `maxPendingCalls`（例如 256），超限立即 reject；
  对应 WC-05。

### 4. `timeoutMs` 参数未校验，连接/重连等待不计入超时

- **依据**：`call()` 中 `timeoutMs = options.timeoutMs ?? 10000`，只有
  `timeoutMs > 0` 才创建定时器；负数与 `NaN` 会被静默当作“不超时”。
  另外 `await ensureConnected()` 发生在定时器创建之前，重连等待时间不计入
  `timeoutMs`。
- **影响**：错误配置会导致永久等待；重连场景下实际耗时可能远超调用方预期。
- **建议**：明确并校验参数语义（`0` 表示不超时，负数/`NaN` 抛参数错误），
  并让超时覆盖“连接 + 发送 + 等待响应”全程。对应 WC-06。

## P2 · 功能/文档一致性

### 5. `DxHttp` 不支持外部 AbortSignal

- **依据**：`client/http/types.ts` 的 `DxHttpRequestConfig` 没有 `signal`；
  `CoreRequest` 只使用内部超时 `AbortController`。
- **影响**：页面切换或组件卸载时无法取消正在进行的 HTTP 请求。
- **建议**：支持 `config.signal`，与内部 controller 合并；文档同步。

### 6. `DxHttp` 的 `params` 在 URL 带 fragment 时拼接错误

- **依据**：`client/http/request.ts` 的 `get_url()`：
  ```ts
  return `${url}${url.includes("?") ? "&" : "?"}${queryString}`;
  ```
  `/path#section` + `params` 会得到 `/path#section?a=1`，query 被放到
  fragment 之后，服务端接收不到。
- **建议**：使用 `URL` 对象设置 `searchParams`，或在 `#` 之前插入 query。

### 7. 文档与实现不一致：`RequestTimeoutError` 的导出状态

- **依据**：`client/dxhttp.ts` 已经导出 `RequestTimeoutError`，但
  `docs/http.md` 仍写“`RequestTimeoutError` 目前未从包入口导出”。
- **建议**：更新文档；调用方可以直接 `instanceof RequestTimeoutError`。

### 8. 文档与实现不一致：非 JSON 响应体的错误类型

- **依据**：`DxHttp.request()` 的 `catch` 会把 `CoreResponse` 抛出的
  `SyntaxError` 包装成 `DxHttpError`（`code: "NETWORK"`）；
  `docs/http.md` 说“`response.json()` 会抛 `SyntaxError`，需要在调用方处理”。
- **建议**：统一文档；或为解析失败增加独立错误码（如 `PARSE`），
  避免与网络错误混淆。

### 9. `DxSocket.bind()` 发送成功即标记 `bound`，不等待服务端 ack

- **依据**：`bind()` 在 `sendRaw()` 返回后立即设置
  `task.status = "bound"`；服务端确认只在后续 `"bind"` 事件中体现。
- **影响**：`getTaskStatus()` 可能与服务端短暂不一致；绑定失败无法在
  `bind()` 的 Promise 中感知。
- **建议**：增加 `awaitAck` 选项（等待对应 `"bind"` 事件或超时），
  或在文档中明确当前语义。

### 10. 多实例共享 cyctron 单连接会互相覆盖

- **依据**：cyctron `docs/websocket.md` 明确“当前实现只保存一个全局连接，
  后连接的客户端会覆盖前一个”；webdx 的 `DxSocket` 文档未提示这一点。
- **影响**：同一宿主页面里创建两个 `DxSocket`（例如 chat 与 plugins 同时
  嵌入）后，后创建的连接会踢掉前一个，表现为随机断线。
- **建议**：文档增加单例建议；或提供按 URL 复用实例的工厂
  （`DxSocket.shared(url, config)`）。

## P3 · 体验与健壮性

### 11. SSE 空消息块也会触发 `onmessage`

- **依据**：`docs/sse.md` 的“限制”明确“每条消息都会触发 `onmessage`
  （包括没有 `data` 的空消息块）”。
- **影响**：调用方需要对 `data === ""` 做额外过滤，容易误处理。
- **建议**：默认跳过空 `data` 块，或提供 `skipEmpty` 选项。

### 12. `buildSseUrl` 对循环引用的 `args` 抛出原生 TypeError

- **依据**：`client/sse/client.ts` 的 `buildSseUrl()` 直接调用
  `JSON.stringify(query.args)`，没有捕获异常。
- **影响**：错误信息不明确，且发生在 URL 构造阶段。
- **建议**：捕获并抛出带字段说明的错误，或在文档中注明限制。

### 13. `timeout: 0` 在 `DxHttp` 与 `DxSocket` 中语义不一致

- **依据**：`DxHttp` 的 `CoreRequest` 使用 `setTimeout(..., timeout)`，
  `0` 会立即 abort；`DxSocket.call` 的 `timeoutMs = 0` 表示不设超时。
- **建议**：统一为“`0` 表示不超时”，或在两处文档中分别明确。

## 提交建议

本机没有 `gh`，可在具备权限的机器上执行：

```bash
gh issue create -R funxdata/webdx \
  --title "[DxSocket] call() 缺少 AbortSignal 取消能力" \
  --body-file docs/issues/webdx-1.1.8.md
```

也可以按条目拆成多个 issue；建议优先处理第 1–4 项（与
`todo/06-socket-call.md` 的 WC-02 / WC-04 / WC-05 / WC-06 对应）。
