// src/route/list.ts
import {
  card_tpl,
  material_drawer_tpl,
  material_edit_form_tpl,
} from "../templates.ts";
import {
  getMaterialFileByUuid,
  getMaterialFilePage,
  softDeleteMaterialFileByUuid,
  updateMaterialFileByUuid,
} from "../apis/material.ts";
import { getMaterialTypeList } from "../apis/type.ts";
import type { Tpl } from "@funxdata/pages/tplstype";
import {
  tpl_dialog_alert,
  tpl_dialog_confirm,
  tpl_page_empty,
} from "@funxdata/template/uicomps";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

/** 素材列表每页加载数量（material_lib 上限 100）。 */
const PAGE_SIZE = 50;

// 模块级筛选状态
let currentTypeUid: string | null = null;
let searchKeyword = "";
// deno-lint-ignore no-explicit-any
let typeMapCache: Map<string, any> | null = null;
// deno-lint-ignore no-explicit-any
let materialMap = new Map<string, any>();

// 分页状态
let currentPage = 1;
let isLoading = false;
let hasMore = true;
let loadedCount = 0;

/** 素材页作用域查询：SPA 切到插件页等其它页面后，全局事件不能落到别的页面同名容器。 */
function isMaterialPageActive(): boolean {
  return !!document.querySelector('[data-page="material"]');
}

function getMaterialContainer(): HTMLElement | null {
  return document.querySelector(
    '[data-page="material"] #material-cards-content',
  ) as HTMLElement | null;
}

function getMaterialLoadMore(): HTMLElement | null {
  return document.querySelector(
    '[data-page="material"] #material-load-more',
  ) as HTMLElement | null;
}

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

/**
 * 素材名称/详细介绍修改后，清空浏览器侧素材搜索缓存，
 * 确保下次搜索按最新数据检索（同时用于可能存在的语义搜索缓存失效）。
 */
function invalidateSearchCache() {
  try {
    const storages = [globalThis.localStorage, globalThis.sessionStorage];
    for (const storage of storages) {
      if (!storage) continue;
      const keys: string[] = [];
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key && /material.*search|search.*material/i.test(key)) keys.push(key);
      }
      keys.forEach((key) => storage.removeItem(key));
    }
  } catch {
    // 隐私模式等场景下 Storage 不可用时忽略
  }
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
  if (!getMaterialContainer()) return;
  currentPage = 1;
  hasMore = true;
  isLoading = false;
  loadedCount = 0;
  materialMap = new Map();
  const container = getMaterialContainer();
  if (container) container.innerHTML = "";
  await loadMaterials();
}

/** 更新底部「加载更多」提示。 */
function updateLoadMoreHint() {
  const el = getMaterialLoadMore();
  if (!el) return;
  if (isLoading) {
    el.innerHTML = `<span class="material-load-more-text">加载中…</span>`;
    return;
  }
  if (loadedCount === 0) {
    el.innerHTML = "";
    return;
  }
  if (hasMore) {
    el.innerHTML =
      `<button class="vg-btn btn-size-sm material-load-more-btn" type="button" data-action="load-more">` +
      `<i class="vg-icon icon-down" aria-hidden="true"></i><span>加载更多</span></button>` +
      `<span class="material-load-more-tip">或继续向下滚动自动加载</span>`;
  } else {
    el.innerHTML =
      `<span class="material-load-more-text">已加载全部 ${loadedCount} 个素材</span>`;
  }
}

/**
 * 加载素材列表（分页，每次 50 个）
 */
async function loadMaterials() {
  const container = getMaterialContainer();
  if (!container) return;
  if (isLoading || !hasMore) return;

  isLoading = true;
  updateLoadMoreHint();

  try {
    // 构建结构化查询条件
    const filter: Record<string, unknown> = {};
    if (searchKeyword) filter.keyword = searchKeyword;
    if (currentTypeUid) filter.type_uid = currentTypeUid;

    const materials = await getMaterialFilePage(currentPage, PAGE_SIZE, filter);

    if (!Array.isArray(materials) || materials.length === 0) {
      if (currentPage === 1) {
        loadedCount = 0;
        materialMap = new Map();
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
    const processed = materials.map((m: any) => {
      materialMap.set(m.uuid, m);
      return {
        ...m,
        cover_url: m.cover || "",
        type_icon: typeMap.get(m.type_uid)?.icon || "",
      };
    });

    // 渲染并追加卡片
    const html = await TplToHtml.renderString(card_tpl, { lists: processed });
    container.insertAdjacentHTML("beforeend", html);

    loadedCount += materials.length;
    if (materials.length < PAGE_SIZE) {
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
    updateLoadMoreHint();
  }
}

/** 判断某个滚动容器是否已经接近底部。 */
function isNearBottom(el: HTMLElement | null): boolean {
  if (!el) return false;
  if (el.scrollHeight <= el.clientHeight + 4) return false;
  return el.scrollTop + el.clientHeight >= el.scrollHeight - 240;
}

/**
 * 任意滚动容器触底加载。
 * 素材页在 Piksel 中实际滚动的是 #app / 文档，而不是 #all-cards-content 本身，
 * 因此这里同时检查事件目标、#app、页面滚动元素与视口。
 */
function onMaterialScroll(event?: Event) {
  if (!isMaterialPageActive()) return;
  if (isLoading || !hasMore) return;
  const target = event?.target instanceof HTMLElement ? event.target : null;
  const candidates: (HTMLElement | null)[] = [
    target,
    document.getElementById("app") as HTMLElement | null,
    document.querySelector(
      '[data-page="material"] .tpl-page-body',
    ) as HTMLElement | null,
    getMaterialContainer(),
    document.scrollingElement as HTMLElement | null,
    document.documentElement,
  ];
  for (const el of candidates) {
    if (el && isNearBottom(el)) {
      void loadMaterials();
      return;
    }
  }
  if (
    globalThis.innerHeight + globalThis.scrollY >=
      document.documentElement.scrollHeight - 240
  ) {
    void loadMaterials();
  }
}

/**
 * 素材列表初始化入口
 */
export const material_list = async () => {
  const container = getMaterialContainer();
  if (!container) return;

  // 卡片操作：事件委托（左上角叉删除，右上角提示按钮打开编辑抽屉）
  container.onclick = async (event) => {
    const target = event.target as HTMLElement | null;
    const actionEl = target?.closest("[data-action]") as HTMLElement | null;
    if (!actionEl) return;
    const action = actionEl.getAttribute("data-action") || "";
    const card = actionEl.closest(".material-card") as HTMLElement | null;
    const uuid = card?.getAttribute("data-uuid") || "";
    if (!uuid) return;
    if (action === "delete") {
      event.stopPropagation();
      await openDeleteDialog(uuid);
    } else if (action === "edit") {
      event.stopPropagation();
      await openEditDrawer(uuid);
    }
  };

  // 底部「加载更多」提示点击
  const loadMoreEl = getMaterialLoadMore();
  if (loadMoreEl) {
    loadMoreEl.onclick = (event) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-action="load-more"]')) {
        void loadMaterials();
      }
    };
  }

  // 全局滚动监听：同时覆盖 #app / 文档 / 窗口滚动
  if (g.__materialScrollHandler) {
    document.removeEventListener("scroll", g.__materialScrollHandler, true);
    globalThis.removeEventListener("scroll", g.__materialScrollHandler);
  }
  g.__materialScrollHandler = onMaterialScroll;
  document.addEventListener("scroll", onMaterialScroll, true);
  globalThis.addEventListener("scroll", onMaterialScroll);

  // 重置并加载第一页（50 个）
  await resetAndLoad();
};

async function openEditDrawer(uuid: string) {
  const root = document.querySelector(
    '[data-page="material"] #material-drawer-root',
  ) as HTMLElement | null || document.getElementById("material-drawer-root") ||
    document.body;
  const material = materialMap.get(uuid) || await getMaterialFileByUuid(uuid);
  if (!material) {
    await showAlert("素材不存在", "请刷新后重试");
    return;
  }

  const body = await TplToHtml.renderString(material_edit_form_tpl, {
    name: material.name || "",
    description: material.description || "",
  });
  const footer =
    `<button class="vg-btn btn-size-sm" type="button" data-drawer-action="cancel">取消</button>` +
    `<button class="vg-btn btn-type-brand btn-size-sm" type="button" data-drawer-action="save">保存</button>`;

  root.innerHTML = await TplToHtml.renderString(material_drawer_tpl, {
    title: "编辑素材",
    body,
    footer,
  });

  const dialog = root.querySelector("dialog.vg-drawers") as HTMLDialogElement | null;
  const nameInput = root.querySelector('[data-field="name"]') as HTMLInputElement | null;
  const descInput = root.querySelector('[data-field="description"]') as HTMLTextAreaElement | null;
  const errorEl = root.querySelector('[data-role="error"]') as HTMLElement | null;
  const saveBtn = root.querySelector('[data-drawer-action="save"]') as HTMLButtonElement | null;
  const cancelBtn = root.querySelector('[data-drawer-action="cancel"]') as HTMLButtonElement | null;

  const close = () => {
    if (dialog?.open) dialog.close();
    else root.innerHTML = "";
  };

  dialog?.addEventListener("click", (event) => {
    if (event.target === dialog) close();
  });
  dialog?.addEventListener("close", () => {
    root.innerHTML = "";
  });
  if (dialog) {
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }

  root.querySelectorAll("[data-drawer-close]").forEach((node) => {
    node.addEventListener("click", close);
  });
  cancelBtn?.addEventListener("click", close, { once: true });

  saveBtn?.addEventListener("click", async () => {
    const newName = nameInput?.value.trim() || "";
    const newDescription = descInput?.value.trim() || "";
    if (!newName) {
      if (errorEl) errorEl.textContent = "名称不能为空";
      nameInput?.focus();
      return;
    }
    if (saveBtn.disabled) return;
    saveBtn.disabled = true;
    if (errorEl) errorEl.textContent = "";

    try {
      await updateMaterialFileByUuid(uuid, {
        name: newName,
        description: newDescription,
      });
      close();
      // 修改后清空搜索缓存，并按当前搜索条件重新加载，确保能搜索到新名称/介绍
      invalidateSearchCache();
      await resetAndLoad();
    } catch (error) {
      console.error("保存素材信息失败:", error);
      if (errorEl) errorEl.textContent = "保存失败，请重试";
      saveBtn.disabled = false;
    }
  }, { once: true });

  nameInput?.focus();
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
      invalidateSearchCache();
      await resetAndLoad(); // 刷新列表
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
