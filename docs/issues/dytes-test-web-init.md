# dytes test 对 web 包 init 的源路径校验失败（dytescn/dytes#44）

> 测试时间：2026-12-10。对象：`chat_ui` 1.0.19、`init` 1.0.25、
> `material` 1.0.8、`plugins` 1.0.13、`setting` 1.0.15、`workspace` 1.0.9。

## 结论

6 个 web 包分别执行 `dytes test --json`，全部返回退出码 `3`，失败项相同：

```text
源文件缺失: <pkg>\./setup.json
label: init 脚本 ./setup.json
```

依赖下载、导出文件落盘、锁文件校验均通过，只有 `init` 检查失败。

## 原因

包的清单是：

```json
{
  "exports": { "./src/setup.json": "setup.json", "./assets/xxx.js": "xxx.js" },
  "init": ["./setup.json"]
}
```

`init` 是安装后的文件名；`dytes update` 按 basename 从 S3 下载 `setup.json`，
再在 `web/<name>/setup.json` 执行。`dytes test` 却把 `init` 当成包目录内的
源文件，直接查找 `<pkg>/setup.json`，因此必然缺失。

## 处理

已提交上游 issue：

- [dytescn/dytes#44](https://github.com/dytescn/dytes/issues/44)

建议 `dytes test` 按安装语义解析 `init`：先按 basename 匹配 `exports` 的目标
文件名，使用对应源文件；找不到再回退到包内路径。

## 当前状态（2026-12-11 更新）

`dytes 0.2.34` 已修复该问题。6 个 web 包重新执行 `dytes test --json`，
全部 `passed=true`，退出码 0。上游 [dytescn/dytes#44](https://github.com/dytescn/dytes/issues/44)
已关闭。

## 修复前状态

- `dytes check`：6 个包全部通过
- `dytes test`：6 个包全部因上述上游问题失败
- 修复上游前，`dytes test` 不能作为这些 web 包的发布门禁
