// src/apis/tags.ts
// 会话标签：chatllm 的 tag_* / dialogue_tag_* 接口
// （存储于 dialogue.db 的 dialogue_tag / dialogue_tag_rel 表）。
import { callChatllm } from "./chatllm.ts";

export interface DialogueTag {
  id: string;
  name: string;
  color?: string;
  created_at?: string;
  updated_at?: string;
  dialogue_count?: number;
}

export interface DialogueTagRelation {
  dialogue_id: string;
  tag_id: string;
  name: string;
  color?: string;
}

const normalizeTag = (raw?: Partial<DialogueTag>): DialogueTag => ({
  id: String(raw?.id ?? ""),
  name: String(raw?.name ?? ""),
  color: raw?.color ? String(raw.color) : "",
  created_at: typeof raw?.created_at === "string" ? raw.created_at : undefined,
  updated_at: typeof raw?.updated_at === "string" ? raw.updated_at : undefined,
  dialogue_count: Number(raw?.dialogue_count ?? 0),
});

const normalizeTagList = (list?: Partial<DialogueTag>[]): DialogueTag[] =>
  (list ?? []).map(normalizeTag).filter((item) => item.id && item.name);

/** 列出全部可用标签（含关联对话数量）。 */
export const listTags = async (): Promise<DialogueTag[]> => {
  const data = await callChatllm<{ list?: Partial<DialogueTag>[] }>("tag_list", {});
  return normalizeTagList(data?.list);
};

/** 创建标签；同名标签已存在时返回已有标签。 */
export const createTag = async (
  name: string,
  color?: string,
): Promise<DialogueTag> => {
  const data = await callChatllm<Partial<DialogueTag>>("tag_create", {
    name,
    ...(color ? { color } : {}),
  });
  return normalizeTag(data);
};

/** 更新标签名称 / 颜色。 */
export const updateTag = async (
  id: string,
  updates: { name?: string; color?: string },
): Promise<DialogueTag> => {
  const data = await callChatllm<Partial<DialogueTag>>("tag_update", {
    id,
    ...updates,
  });
  return normalizeTag(data);
};

/** 删除标签（同时清理对话关联）。 */
export const deleteTag = (id: string) =>
  callChatllm<{ id: string; deleted: boolean }>("tag_delete", { id });

/** 查询指定对话的标签。 */
export const getDialogueTags = async (
  dialogueId: string,
): Promise<DialogueTag[]> => {
  const data = await callChatllm<{ list?: Partial<DialogueTag>[] }>(
    "dialogue_tag_list",
    { dialogue_id: dialogueId },
  );
  return normalizeTagList(data?.list);
};

/** 查询全部对话-标签关联（用于侧栏会话标签展示）。 */
export const getAllDialogueTags = async (): Promise<DialogueTagRelation[]> => {
  const data = await callChatllm<{ list?: Partial<DialogueTagRelation>[] }>(
    "dialogue_tag_list",
    {},
  );
  return (data?.list ?? [])
    .map((row) => ({
      dialogue_id: String(row?.dialogue_id ?? ""),
      tag_id: String(row?.tag_id ?? ""),
      name: String(row?.name ?? ""),
      color: row?.color ? String(row.color) : "",
    }))
    .filter((row) => row.dialogue_id && row.tag_id && row.name);
};

/** 覆盖设置对话的标签集合，返回设置后的标签列表。 */
export const setDialogueTags = async (
  dialogueId: string,
  tagIds: string[],
): Promise<DialogueTag[]> => {
  const data = await callChatllm<{ list?: Partial<DialogueTag>[] }>(
    "dialogue_tag_set",
    { dialogue_id: dialogueId, tag_ids: tagIds },
  );
  return normalizeTagList(data?.list);
};
