# Issues

本目录记录 `dytescn/ui` 的 issue、上游依赖问题与验证结论。

## 当前条目

| 文件 | 内容 | 上游跟踪 |
| --- | --- | --- |
| [2026-12-11-framework-scan.md](./2026-12-11-framework-scan.md) | 6 个 UI 包的框架对接扫描与分流结论 | stylesheet#35、icons#2、webdx#1–#3、template#21 |
| [setup-checksum-mismatch.md](./setup-checksum-mismatch.md) | checksums 跨平台合并与 setup.json 校验 | dytescn/ui#1/#2/#4 已关闭；dytes#43 |
| [webdx-1.1.8.md](./webdx-1.1.8.md) | webdx 1.1.8 问题清单 | webdx#1–#3 |
| [dytes-test-web-init.md](./dytes-test-web-init.md) | `dytes test` 对 web init 的源路径校验失败 | dytes#44 |

## 上游 issue 索引

| 仓库 | Issue | 标题 |
| --- | --- | --- |
| funxdata/stylesheet | [#35](https://github.com/funxdata/stylesheet/issues/35) | `tpl-card-tools-inline` 缺少样式 |
| funxdata/icons | [#2](https://github.com/funxdata/icons/issues/2) | CDN `ic.css` MIME 错误（复核后重新打开） |
| funxdata/template | [#21](https://github.com/funxdata/template/issues/21) | 页面接入插槽、透传与 chat composer（0.1.20 已关闭） |
| funxdata/webdx | [#1](https://github.com/funxdata/webdx/issues/1) | Socket 取消/重试/超时参数 |
| funxdata/webdx | [#2](https://github.com/funxdata/webdx/issues/2) | pending/绑定生命周期 |
| funxdata/webdx | [#3](https://github.com/funxdata/webdx/issues/3) | HTTP/SSE 参数与文档一致性 |
| dytescn/dytes | [#43](https://github.com/dytescn/dytes/issues/43) | 跨平台 checksums 合并（0.2.35 已关闭） |
| dytescn/dytes | [#44](https://github.com/dytescn/dytes/issues/44) | web `init` 源路径校验（0.2.34 已关闭） |

## 约定

- 上游问题按 [skills/issue-routing.md](../../skills/issue-routing.md) 分流；
- 修复并验证后更新本目录状态，再删除本地临时兼容代码；
- 不在本目录保存敏感信息。
