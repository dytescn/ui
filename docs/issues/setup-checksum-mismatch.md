# setup.json checksums 与产物不一致（dytescn/ui#1、#2）

> 分析对象：`material_ui` 1.0.6、`workspace_ui` 1.0.7。
> 现象：安装端下载 `setup.json` 后校验失败并删除文件；`material.js` /
> `workspace*.js` 正常。

## 现象

```text
文件大小不匹配: setup.json（期望 1353，实际 1421）   # material 1.0.6
文件大小不匹配: setup.json（期望 3285，实际 3442）   # workspace 1.0.7
```

## 根因

`dytes publish` 原样上传工作区文件，并把 `platform/远程文件名` 的
size / SHA-256 合并进远端清单：

- 两个包都没有 `platform-exports`，产物对象路径不带平台
  （`webs/<name>/<version>/setup.json`），Linux 与 Windows 发布共用同一对象；
- 清单 `checksums` 的键却按平台区分（`linux/setup.json`、`windows/setup.json`），
  后发布的平台只覆盖自己的键，不会覆盖另一个平台。

本地 `core.autocrlf=true` 检出时，`src/setup.json` 在工作区是 CRLF：

| 包 | git blob（LF） | 工作区 CRLF |
| --- | --- | --- |
| `material_ui` | 1353 | 1421 |
| `workspace_ui` | 3285 | 3442 |

1353 / 3285 正是清单里 `linux/setup.json` 的值（Linux CI 发布），
1421 / 3442 是 S3 上实际对象的大小（Windows 本地发布覆盖）。
Linux 安装端按 `linux/setup.json` 校验，于是失败。

即：不是清单算错，而是同一版本化对象被换行符不同的另一次发布覆盖。

## 修复

1. 仓库根目录新增 `.gitattributes`，`* text=auto eol=lf`，确保任何平台
   检出的发布源文件都逐字节一致；二进制扩展名显式标记。
2. `release.yml` 新增 `Verify export files` 步骤：发布前逐项检查 `exports`
   文件存在、不含 CRLF，并校验 `src/setup.json` 结构；不通过则终止发布。
3. 文档（根 README、`skills/code.md`）补充 LF 行尾约束。

## 线上同步（2026-12-10）

| Issue | 状态 | 结论 |
| --- | --- | --- |
| [#1](https://github.com/dytescn/ui/issues/1) material_ui 1.0.6 | **closed** | 1.0.7 已修复；当前 1.0.8 的 `windows/setup.json.size = 1357`，CDN 实际 1357 |
| [#2](https://github.com/dytescn/ui/issues/2) workspace_ui 1.0.7 | **closed** | 1.0.8 已修复；当前 1.0.9 的 `windows/setup.json.size = 3293`，CDN 实际 3293 |
| [#4](https://github.com/dytescn/ui/issues/4) 跨平台 checksums 合并 | **closed** | 6 个 UI 包清单已改为无平台前缀并重算 size/SHA-256；上游根因转 [dytescn/dytes#43](https://github.com/dytescn/dytes/issues/43) |

## 后续

- 已污染的对象（`webs/material/1.0.6/setup.json`、
  `webs/workspace/1.0.7/setup.json`）需要在 Linux 上重新发布同版本覆盖，
  或发布新版本；`dytes publish` 会重算并覆盖清单。
- 上游 `dytes` 已提交 [dytescn/dytes#43](https://github.com/dytescn/dytes/issues/43)：
  无 `platform-exports` 的包，同一远程文件名的 checksums 不应按平台分键保存；
  合并到不同 checksum 时应拒绝发布。
