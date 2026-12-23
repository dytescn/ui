// 素材文件
type MaterialFile struct {
	UUID     string `json:"uuid" gorm:"column:uuid;comment:'参数编号'"`
	PUID     string `json:"puid" gorm:"column:puid;comment:'项目编号'"`
	OUID     string `json:"ouid" gorm:"column:ouid;comment:'组织编号'"`
	FlowUID  string `json:"flow_uid" gorm:"column:flow_uid;comment:'流程编号'"`
	TypeUID  string `json:"type_uid" gorm:"column:type_uid;comment:'项目编号'"`
	Name     string `json:"name" gorm:"column:name;comment:'网页文件'"`
	Desc     string `json:"desc" gorm:"column:desc;comment:'网页文件描述'"`
	CreateBy string `json:"create_by" gorm:"column:create_by;comment:'创建人'"`
	Cover    string `json:"cover" gorm:"column:cover;comment:'封面图'"`
	gorm.Model
}

// 素材类型
type MaterialType struct {
	UUID     string `json:"uuid" gorm:"column:uuid;comment:'类型编号'"`
	TypeName string `json:"type_name" gorm:"column:type_name;comment:'类型名称'"`
	Icon     string `json:"icon" gorm:"column:icon;comment:'类型名称'"`
	gorm.Model
}

// 素材版本
type MaterialVersion struct {
	UUID     string `json:"uuid" gorm:"column:uuid;comment:'类型编号'"`
	Cover    string `json:"cover" gorm:"column:cover;comment:'封面图'"`
	MaterialUID  string `json:"page_uid" gorm:"column:page_uid;comment:'网页id'"`
	ChildUID string `json:"child_uid" gorm:"column:child_uid;comment:'节点id'"`
	SoftVer  string `json:"soft_ver" gorm:"column:soft_ver;comment:'软件版本'"`
	Name     string `json:"name" gorm:"column:name;comment:'版本名称'"`
	Logs     string `json:"logs" gorm:"column:logs;comment:'版本描述'"`
	FUID     string `json:"fuid" gorm:"column:fuid;comment:'文件编号'"`
	CreateBy string `json:"create_by" gorm:"column:create_by;comment:'创建人'"`
	gorm.Model
}

## 接口（material_lib 1.0.11）

| 方法 | FFI-Symbol | 作用 |
| --- | --- | --- |
| `getMaterialFilePage` | `file_list` | 素材分页列表 |
| `getMaterialFileByUuid` | `file_get` | 素材详情 |
| `insertMaterialFile` | `file_create` | 新建素材 |
| `updateMaterialFileByUuid` | `file_update` | 更新素材（名称 / 描述） |
| `softDeleteMaterialFileByUuid` | `file_delete` | 软删除素材 |
| `getMaterialFormatList` | `format_list` | 素材格式规范（图片 / SVG / 字体 / 视频 / 音频） |
| `getMaterialFilePreview` | `file_preview` | 单个素材的预览信息与可访问 URL |

## 素材格式规范

素材内容只包含以下五类（与 `material_lib` `format_list` 一致；设计工程文件
`cdr` / `psd` / `ai` 等由 workspace 管理，压缩包与普通文档不属于素材内容）：

| kind | label | 扩展名 | 预览方式 |
| --- | --- | --- | --- |
| `image` | 图片 | `png` `jpg` `jpeg` `gif` `webp` `bmp` `ico` | `<img>` |
| `svg` | SVG 矢量 | `svg` | `<img>` |
| `font` | 字体 | `ttf` `otf` `woff` `woff2` | `FontFace` 加载 + 预览文字 / 字号 |
| `video` | 视频 | `mp4` `webm` `mov` `m4v` | `<video controls>` |
| `audio` | 音频 | `mp3` `wav` `ogg` `m4a` `flac` | `<audio controls>` |

`file_preview` 返回示例：

```json
{
  "uuid": "...",
  "name": "Inter Regular（400，@fontsource）",
  "type_name": "字体",
  "cover": "/assets/<cover>.svg",
  "fuid": "<ostfil 存储 uuid>",
  "format": "font",
  "label": "字体",
  "preview": "font",
  "supported": true,
  "ext": "woff2",
  "mime": "font/woff2",
  "size": 23184,
  "url": "/assets/<fuid>.woff2"
}
```

- 图片 / SVG：`url` 为封面（原文件）地址；
- 字体 / 视频 / 音频：`material_lib` 按需把 `storage/<fuid>/original` 发布到
  `web/assets/<fuid>.<ext>` 后返回 `/assets/<fuid>.<ext>`；
- 不在规范内的格式：`supported = false`、`preview = "none"`，抽屉显示提示并给出
  新窗口打开链接（如有）。