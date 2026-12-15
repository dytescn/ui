// src/route/list.ts
import { card_tpl } from "../templates.ts";
import {
  getMaterialFilePage,          // 改用分页查询
  updateMaterialFile,
  softDeleteMaterialFileByUuid,
} from "../apis/material.ts";
import { getMaterialTypeList } from "../apis/type.ts";
import { getPageSizeForScreen } from "../utils/scroll.ts";
import type { Tpl } from "@funxdata/pages/tplstype";
import {
  tpl_dialog_alert,
  tpl_dialog_confirm,
  tpl_dialog_form,
  tpl_page_empty,
} from "@funxdata/template/uicomps";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

// 模块级筛选状态
let currentTypeUid: string | null = null;
let searchKeyword = "";
// deno-lint-ignore no-explicit-any
let typeMapCache: Map<string, any> | null = null;

// 分页状态
let currentPage = 1;
let pageSize = 40; // 默认值，初始化时根据屏幕调整
let isLoading = false;
let hasMore = true;
let scrollContainer: HTMLElement | null = null;

// 获取类型映射（带缓存）
// deno-lint-ignore no-explicit-any
async function getTypeMap(): Promise<Map<string, any>> {
  if (typeMapCache) return typeMapCache;

  const types = await getMaterialTypeList();
  const map = new Map();
  if (Array.isArray(types)) {
    // deno-lint-ignore no-explicit-any
    types.forEach((t: any) => map.set(t.uuid, t));
  }
  typeMapCache = map;
  return map;
}

// 监听类型筛选事件（路由重新进入时先移除旧监听，避免叠加）
// deno-lint-ignore no-explicit-any
const g = globalThis as any;
if (g.__materialTypeChangeHandler) {
  globalThis.removeEventListener("material-type-change", g.__materialTypeChangeHandler);
}
const onMaterialTypeChange = (e: Event) => {
  const customEvent = e as CustomEvent;
  currentTypeUid = customEvent.detail || null;
  resetAndLoad();
};
g.__materialTypeChangeHandler = onMaterialTypeChange;
globalThis.addEventListener("material-type-change", onMaterialTypeChange);

// 监听搜索事件（同上）
if (g.__materialSearchChangeHandler) {
  globalThis.removeEventListener("material-search-change", g.__materialSearchChangeHandler);
}
const onMaterialSearchChange = (e: Event) => {
  const customEvent = e as CustomEvent;
  searchKeyword = customEvent.detail || "";
  resetAndLoad();
};
g.__materialSearchChangeHandler = onMaterialSearchChange;
globalThis.addEventListener("material-search-change", onMaterialSearchChange);

/**
 * 重置状态并加载第一页
 */
async function resetAndLoad() {
  currentPage = 1;
  hasMore = true;
  isLoading = false;
  const container = document.getElementById("all-cards-content");
  if (container) container.innerHTML = '';
  await loadMaterials();
}

/**
 * 加载素材列表（分页）
 */
async function loadMaterials() {
  const container = document.getElementById("all-cards-content");
  if (!container) return;
  if (isLoading || !hasMore) return;

  isLoading = true;

  try {
    // 构建结构化查询条件（不再拼接 SQL 字符串）
    const filter: Record<string, unknown> = {};
    if (searchKeyword) filter.keyword = searchKeyword;
    if (currentTypeUid) filter.type_uid = currentTypeUid;

    // 使用分页 API 获取当前页数据
    const materials = await getMaterialFilePage(currentPage, pageSize, filter);

    if (!Array.isArray(materials) || materials.length === 0) {
      if (currentPage === 1) {
        container.innerHTML = await TplToHtml.renderString(tpl_page_empty, {
          empty: { title: "暂无素材", description: "上传素材后会显示在这里" },
        });
      }
      hasMore = false;
      return;
    }

    // 获取类型映射（用于图标）
    const typeMap = await getTypeMap();
    // deno-lint-ignore no-explicit-any
    const processed = materials.map((m: any) => ({
      ...m,
      type_icon: typeMap.get(m.type_uid)?.icon || "",
    }));

    // 渲染并追加卡片
    const html = await TplToHtml.renderString(card_tpl, { lists: processed });
    container.insertAdjacentHTML('beforeend', html);
    bindCardEvents(container);

    // 判断是否还有更多
    if (materials.length < pageSize) {
      hasMore = false;
    } else {
      currentPage++;
    }
  } catch (error) {
    console.error("加载素材列表失败:", error);
    if (currentPage === 1) {
      container.innerHTML = await TplToHtml.renderString(tpl_page_empty, {
        empty: { title: "加载失败", description: "请刷新重试" },
      });
    }
    hasMore = false;
  } finally {
    isLoading = false;
  }
}

/**
 * 滚动加载处理函数
 */
function handleScroll() {
  if (!scrollContainer || isLoading || !hasMore) return;

  const { scrollTop, scrollHeight, clientHeight } = scrollContainer;
  // 距离底部 200px 时触发加载
  if (scrollTop + clientHeight >= scrollHeight - 200) {
    loadMaterials();
  }
}

/**
 * 初始化滚动监听
 */
function initScrollListener() {
  scrollContainer = document.getElementById("all-cards-content");
  if (scrollContainer) {
    scrollContainer.addEventListener("scroll", handleScroll);
  }
}

/**
 * 素材列表初始化入口
 */
export const material_list = async () => {
  const container = document.getElementById("all-cards-content");
  if (!container) return;

  // 根据屏幕计算合适的 pageSize
  pageSize = getPageSizeForScreen(container, 240, 220);
  console.log("动态 pageSize:", pageSize);

  // 初始化滚动监听（仅绑定一次）
  if (!scrollContainer) {
    initScrollListener();
  }

  // 重置并加载第一页
  await resetAndLoad();
};

// ===================== 卡片操作（保持不变） =====================

function bindCardEvents(container: HTMLElement) {
  container.querySelectorAll(".tpl-card").forEach((card) => {
    const id = Number(card.getAttribute("data-id"));
    const uuid = card.getAttribute("data-uuid") || "";

    const menuBtn = card.querySelector('[data-action="menu"]');
    menuBtn?.addEventListener("click", (event) => {
      event.stopPropagation();
      card.querySelector(".vg-dropdowns-content")?.classList.toggle("hide");
    });

    const renameLi = card.querySelector('[data-action="rename"]');
    renameLi?.addEventListener("click", () => {
      openRenameDialog(id, card.querySelector(".tpl-card-name")?.textContent || "");
    });

    const deleteLi = card.querySelector('[data-action="delete"]');
    deleteLi?.addEventListener("click", () => {
      openDeleteDialog(uuid);
    });
  });
}

async function openRenameDialog(id: number, currentName: string) {
  const popup = document.getElementById("popup");
  if (!popup) return;

  popup.innerHTML = await TplToHtml.renderString(tpl_dialog_form, {
    title: "重命名素材",
    fields: [{
      name: "name",
      label: "名称",
      placeholder: "请输入新名称",
      value: currentName,
    }],
  });

  const input = popup.querySelector(
    '[data-field="name"] input',
  ) as HTMLInputElement;
  const errorTip = popup.querySelector(
    '[data-field="name"] .error-tip',
  ) as HTMLElement;
  const confirmBtn = popup.querySelector(
    '[data-dialog-action="confirm"]',
  ) as HTMLButtonElement;
  const cancelBtn = popup.querySelector(
    '[data-dialog-action="cancel"]',
  ) as HTMLButtonElement;

  cancelBtn?.addEventListener("click", () => { popup.innerHTML = ""; }, { once: true });

  confirmBtn?.addEventListener("click", async () => {
    const newName = input?.value?.trim() || "";
    if (!newName) {
      errorTip.textContent = "名称不能为空";
      errorTip.classList.add("error");
      return;
    }
    if (confirmBtn.disabled) return;
    confirmBtn.disabled = true;

    try {
      await updateMaterialFile(id, { name: newName });
      popup.innerHTML = "";
      resetAndLoad(); // 刷新列表
    } catch (error) {
      console.error("重命名失败:", error);
      errorTip.textContent = "操作失败，请重试";
      errorTip.classList.add("error");
      confirmBtn.disabled = false;
    }
  }, { once: true });
}

async function openDeleteDialog(uuid: string) {
  const popup = document.getElementById("popup");
  if (!popup) return;

  popup.innerHTML = await TplToHtml.renderString(tpl_dialog_confirm, {
    title: "删除确认",
    message: "确定删除素材吗？删除后将无法恢复。",
    danger: true,
  });

  const confirmBtn = popup.querySelector(
    '[data-dialog-action="confirm"]',
  ) as HTMLButtonElement;
  const cancelBtn = popup.querySelector(
    '[data-dialog-action="cancel"]',
  ) as HTMLButtonElement;

  cancelBtn?.addEventListener("click", () => { popup.innerHTML = ""; }, { once: true });

  confirmBtn?.addEventListener("click", async () => {
    if (confirmBtn.disabled) return;
    confirmBtn.disabled = true;

    try {
      await softDeleteMaterialFileByUuid(uuid);
      popup.innerHTML = "";
      resetAndLoad(); // 刷新列表
    } catch (error) {
      console.error("删除失败:", error);
      await showAlert("删除失败", "请重试");
      confirmBtn.disabled = false;
    }
  }, { once: true });
}

/** 页面内错误对话框，替代阻塞式 alert()。 */
async function showAlert(title: string, message: string): Promise<void> {
  const html = await TplToHtml.renderString(tpl_dialog_alert, { title, message });
  const wrapper = document.createElement("div");
  wrapper.innerHTML = html;
  const dialogBox = wrapper.firstElementChild as HTMLElement | null;
  if (!dialogBox) return;
  document.body.appendChild(dialogBox);
  return new Promise((resolve) => {
    const btn = dialogBox.querySelector(
      '[data-dialog-action="confirm"]',
    ) as HTMLButtonElement | null;
    const close = () => {
      dialogBox.remove();
      resolve();
    };
    if (btn) btn.addEventListener("click", close);
    else close();
  });
}