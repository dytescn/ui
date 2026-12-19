1. 项目表 projects
字段名	类型	约束	说明
uuid	TEXT	PRIMARY KEY	项目编号
organ_uid	TEXT	INDEX	所属组织 UID
create_by	TEXT	INDEX	项目创建人
pro_tpl_uid	TEXT	INDEX	项目模板 UID
cover	TEXT		封面图片地址
name	TEXT		项目名称
description	TEXT		项目描述
sort	INTEGER		排序值
schedule	TEXT		进度信息
is_private	INTEGER	DEFAULT 0	是否私有（0/1）
is_archived	INTEGER	DEFAULT 0	是否归档（0/1）
archive_time	DATETIME	NULL	归档时间
open_begin_time	DATETIME	NULL	任务开始时间（若启用）
open_task_private	INTEGER	DEFAULT 0	新任务默认开启隐私模式（0/1）
begin_time	DATETIME	NULL	项目开始日期
end_time	DATETIME	NULL	项目截止日期
recycle_time	DATETIME	NULL	回收时间
is_recycled	INTEGER	DEFAULT 0	是否已回收（0/1）
auto_update_schedule	INTEGER	DEFAULT 0	自动更新项目进度（0/1）
created_at	DATETIME	NOT NULL	创建时间
updated_at	DATETIME	NOT NULL	更新时间
deleted_at	DATETIME	INDEX	软删除时间（用于回收站）
备注：is_follow 字段为运行时计算，不持久化。

2. 项目更新记录表 project_features
字段名	类型	约束	说明
uuid	TEXT	PRIMARY KEY	记录编号
project_uid	TEXT	INDEX	所属项目编号
name	TEXT		名称
description	TEXT		描述
created_at	DATETIME	NOT NULL	创建时间
updated_at	DATETIME	NOT NULL	更新时间
3. 项目版本表 project_versions
字段名	类型	约束	说明
uuid	TEXT	PRIMARY KEY	版本编号
project_uid	TEXT	INDEX	所属项目编号
name	TEXT		版本名称
description	TEXT		版本描述
start_time	DATETIME	NULL	开始时间
publish_time	DATETIME	NULL	实际发布时间
plan_publish_time	DATETIME	NULL	计划发布时间
schedule	INTEGER		进度百分比（0-100）
status	INTEGER		状态：0未开始，2延期，3已发布
features_uid	TEXT	INDEX	关联的版本库编号
created_at	DATETIME	NOT NULL	创建时间
updated_at	DATETIME	NOT NULL	更新时间
4. 项目版本日志表 project_version_logs
字段名	类型	约束	说明
uuid	TEXT	PRIMARY KEY	日志编号
staff_uid	TEXT	INDEX	操作员工 UID
content	TEXT		操作内容描述
remark	TEXT		日志备注
log_type	TEXT		操作类型
task_uid	TEXT	INDEX	关联任务 UID
project_uid	TEXT	INDEX	关联项目编号
features_uid	TEXT	INDEX	关联版本库编号
created_at	DATETIME	NOT NULL	创建时间
5. 项目日志表 project_logs
字段名	类型	约束	说明
uuid	TEXT	PRIMARY KEY	日志编号
project_uid	TEXT	INDEX	关联项目编号
task_uid	TEXT	INDEX	关联任务 UID
staff_uid	TEXT	INDEX	操作员工 UID
content	TEXT		操作内容
remark	TEXT		备注
log_type	TEXT		日志类型
action_type	TEXT		场景类型
to_staff_uid	TEXT	INDEX	目标员工 UID
is_comment	INTEGER	DEFAULT 0	是否为评论（0/1）
created_at	DATETIME	NOT NULL	创建时间
6. 设计文件表 design_files
字段名	类型	约束	说明
uuid	TEXT	PRIMARY KEY	文件编号
project_uid	TEXT	INDEX	所属项目编号
organ_uid	TEXT	INDEX	所属组织编号
flow_uid	TEXT	INDEX	关联流程编号
type_uid	TEXT	INDEX	文件类型编号
name	TEXT		文件名称
description	TEXT		文件描述
create_by	TEXT	INDEX	创建人
cover	TEXT		封面图地址
fuid	TEXT		主文件 ostfil 存储编号
latest_version_uuid	TEXT		最新版本编号（每次保存 / 升版时更新）
latest_version_name	TEXT		最新版本名称（如 v1797308939）
created_at	DATETIME	NOT NULL	创建时间
updated_at	DATETIME	NOT NULL	更新时间
7. 设计文件类型表 design_types
字段名	类型	约束	说明
uuid	TEXT	PRIMARY KEY	类型编号
type_name	TEXT		类型名称
icon	TEXT		类型图标
extra	TEXT		文件后缀名
created_at	DATETIME	NOT NULL	创建时间
updated_at	DATETIME	NOT NULL	更新时间
8. 设计文件版本表 design_versions
字段名	类型	约束	说明
uuid	TEXT	PRIMARY KEY	版本编号
cover	TEXT		封面图地址
design_uid	TEXT	INDEX	关联的设计文件编号
child_uid	TEXT	INDEX	关联的节点编号
soft_ver	TEXT		软件版本号
name	TEXT		版本名称
logs	TEXT		版本描述
fuid	TEXT	INDEX	关联的文件存储编号
create_by	TEXT	INDEX	创建人
created_at	DATETIME	NOT NULL	创建时间
updated_at	DATETIME	NOT NULL	更新时间
9. 版本对象映射表 design_version_objects
字段名	类型	约束	说明
uuid	TEXT	PRIMARY KEY	映射记录编号
design_uid	TEXT	INDEX	关联的设计文件编号（文件 uuid）
version_uuid	TEXT	INDEX	关联的设计版本编号（版本 uuid）
project_uid	TEXT	INDEX	所属项目编号
db_name	TEXT		designdb 库名（约定为设计文件 uuid）
collection	TEXT		designdb 集合名（约定 objects）
object_uid	TEXT		designdb 对象 id（约定为版本 uuid）
object_info	TEXT		designdb 对象信息（JSON 文本）
created_at	DATETIME	NOT NULL	创建时间
updated_at	DATETIME	NOT NULL	更新时间
10. 设计文件变动日志表 design_file_logs
字段名	类型	约束	说明
uuid	TEXT	PRIMARY KEY	日志编号
design_uid	TEXT	INDEX	关联的设计文件编号（文件 uuid）
project_uid	TEXT	INDEX	所属项目编号
version_uuid	TEXT	INDEX	关联的设计版本编号（可选）
action	TEXT		变动类型：create / upgrade / delete
content	TEXT		变动描述
remark	TEXT		备注
create_by	TEXT		操作人
created_at	DATETIME	NOT NULL	创建时间
备注：创建项目（project_create）只写 projects 表，不生成版本、映射或日志；文件保存（save_design）时升版，写 design_versions、design_version_objects、design_file_logs，并把 design_files.latest_version_uuid / latest_version_name 更新为本次版本。
11. screen 大屏设计文件
- 设计类型 type_name=screen（icon=digitalscreen、extra=screen）；工作目录位于 `<run_dir>/screen/*.screen`，其中 `screen.json` 记录 version / port / project / file_uuid / file_name / project_dir。
- workspace 文件管理“添加大屏文件”调用 workspace_lib `screen_work_dir_list` 列出 `.screen` 工作目录，再调用 `upgrade_screen_design`（register=true）登记为 design_files（关联 file_uuid）并生成首个版本 / 映射 / 日志。
- screen_plugins 的 screen_edit / screen_sync / screen_publish / 首次加载优化成功后自动调用 `upgrade_screen_design`，写入 design_versions、design_version_objects（db_name=文件 uuid、collection=objects、object_uid=版本 uuid、object_info 含项目/版本/工作目录/文件摘要）、design_file_logs，并更新 design_files.latest_version_*。
- 点击 screen 文件卡片时，workspace_lib.open_design 按 `screen.json` 的 file_uuid / file_name / project 或目录名找到 `.screen` 工作目录并启动 screen。
12. design_soft / ArtCraft 设计软件文件
- 设计类型（cadcraft / deckcraft / designcraft / effectcraft / filmcraft / pdfcraft / photocraft / vectorcraft）可设置同名 `icon`，workspace_ui 内嵌对应软件角标图标。
- 点击文件卡片调用 `open_design`，workspace_lib 把设计类型作为 `keyword` 传给 designsoft_lib，由 designsoft_lib 启动对应设计软件并把文件路径传给它。
- 点击文件卡片调用 `open_design` 打开对应软件；打开成功后用文件的 `fuid` 作为 AI 对话 uuid（create/续聊），实现文件 ↔ 对话一对一：跳转 `/chat?uid=<fuid>&autoSend=开始编辑 xx 文件了。`，由 chat_ui 自动发送消息。对话不存在时 chatllm 以该 uuid 新建可见对话（请求 `show_status: 1`；默认 2 仍用于 plugins_uid 回调隐藏对话）。没有 `fuid` 的（screen 工作目录等）沿用按文件名匹配/新建对话。
13. 添加文件（本机文件 / 目录导入）
- 「添加文件」按钮先弹出选择来源对话框（选择文件 / 选择文件夹），再通过 cyctron SSE（`/sse?lib=sysinfo&symbol=post_choose_file` / `post_choose_dir`，`once=1`，复用 `@funxdata/webdx/dxsse` 的 `buildSseUrl` + `fetchEventSource`，封装在 `src/apis/sysinfo_dialog.ts` 的 `pickSystemFile` / `pickSystemDir`）调用 sysinfo.dll 获取本地路径。
- 选择文件：调用 workspace_lib `import_design`，可编辑的设计文件（cdr/psd/indd/ai/dwg/dxf/svg/pdf/pcraft/ecproj/fcproj/deckcraft/designcraft 等）经 `libostfil.post_storage` 迁移进 storage，并写 design_files / design_versions / design_version_objects / design_file_logs；不是可编辑设计文件时返回 400104。
- 选择目录：先调用 `design_dir_match` 匹配目录规则；命中 screen（含 `screen.json` 或目录名以 `.screen` 结尾）时调用 `import_design` 走 `upgrade_screen_design` 注册；未命中时弹出目录规则对话框，选择设计类型并保存规则后导入。
- 目录规则表 design_dir_rules：uuid / type_uid / type_name / rule_type（path | suffix | has_file）/ pattern / created_at / updated_at；规则 CRUD 接口 `design_dir_rule_list/get/create/update/delete`。