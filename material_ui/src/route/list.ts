// src/route/list.ts
import {
  tpl_material_card as material_card_tpl,
  tpl_material_preview as material_preview_tpl,
} from "@funxdata/template/uicomps";
import {
  getMaterialFileByUuid,
  getMaterialFilePage,
  getMaterialFilePreview,
  softDeleteMaterialFileByUuid,
  updateMaterialFileByUuid,
  type MaterialPreviewInfo,
} from "../apis/material.ts";
import { getMaterialTypeList } from "../apis/type.ts";
import { buildPreviewModel } from "../utils/preview.ts";
import type { Tpl } from "@funxdata/pages/tplstype";
import {
  openDialog,
  tpl_drawer,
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

function getMaterialEmpty(): HTMLElement | null {
  return document.querySelector(
    '[data-page="material"] #material-empty-content',
  ) as HTMLElement | null;
}

/** 在素材网格外展示空状态，避免 `.tpl-empty` 被网格列宽压成卡片大小。 */
async function showEmptyState(title: string, description: string) {
  const container = getMaterialContainer();
  const empty = getMaterialEmpty();
  if (container) {
    container.innerHTML = "";
    container.hidden = true;
    container.style.display = "none";
  }
  if (empty) {
    empty.innerHTML = await TplToHtml.renderString(tpl_page_empty, {
      empty: { title, description },
    });
    empty.hidden = false;
  }
}

/** 有卡片数据时隐藏空状态并恢复素材网格。 */
function showMaterialGrid() {
  const container = getMaterialContainer();
  const empty = getMaterialEmpty();
  if (empty) {
    empty.innerHTML = "";
    empty.hidden = true;
  }
  if (container) {
    container.hidden = false;
    container.style.display = "";
  }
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
        await showEmptyState("暂无素材", "上传素材后会显示在这里");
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

    // 渲染并追加卡片：仅保留删除图标按钮（无文字），点击卡片主体打开预览与编辑抽屉
    const cardsHtml = await TplToHtml.renderString(material_card_tpl, {
      lists: processed,
    });
    showMaterialGrid();
    container.insertAdjacentHTML("beforeend", cardsHtml);

    loadedCount += materials.length;
    if (materials.length < PAGE_SIZE) {
      hasMore = false;
    } else {
      currentPage++;
    }
  } catch (error) {
    console.error("加载素材列表失败:", error);
    if (currentPage === 1) {
      await showEmptyState("加载失败", "请刷新重试");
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

  // 卡片操作：仅删除按钮走删除确认；点击卡片主体打开预览与编辑抽屉
  container.onclick = async (event) => {
    const target = event.target as HTMLElement | null;
    const actionEl = target?.closest("[data-action]") as HTMLElement | null;
    const action = actionEl?.getAttribute("data-action") || "";
    const card = (actionEl ?? target?.closest(".tpl-card")) as HTMLElement | null;
    const uuid = card?.getAttribute("data-uuid") || "";
    if (!uuid) return;
    if (action === "delete") {
      event.stopPropagation();
      await openDeleteDialog(uuid);
      return;
    }
    if (action) return;
    event.stopPropagation();
    await openPreviewDrawer(uuid);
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

/** 打开素材预览与编辑抽屉：预览图片 / SVG / 字体 / 视频 / 音频，并可编辑名称与介绍。 */
let previewFontSeq = 0;

async function openPreviewDrawer(uuid: string) {
  const root = (document.querySelector(
    '[data-page="material"] #material-drawer-root',
  ) as HTMLElement | null ||
    document.getElementById("material-drawer-root") ||
    document.body) as HTMLElement;

  let info: MaterialPreviewInfo | null = null;
  try {
    info = await getMaterialFilePreview(uuid);
  } catch (error) {
    console.warn("获取素材预览信息失败，仅加载编辑信息:", error);
  }
  let fallback = materialMap.get(uuid) ?? null;
  if (!info && !fallback) {
    fallback = await getMaterialFileByUuid(uuid).catch(() => null);
  }
  if (!info && !fallback) {
    await showAlert("素材不存在", "请刷新后重试");
    return;
  }

  // 预览信息优先，缺失时用列表记录兜底；两者都合并进模板以便同时编辑名称与介绍。
  const merged: MaterialPreviewInfo = {
    ...(fallback ?? {}),
    ...(info ?? {}),
  };
  const model = buildPreviewModel(merged);
  const body = await TplToHtml.renderString(material_preview_tpl, {
    ...model,
    name: merged.name || "",
    description: merged.description || "",
    type_name: merged.type_name || "",
  });
  const footer =
    `<button class="vg-btn btn-size-sm" type="button" data-drawer-close>关闭</button>` +
    `<button class="vg-btn btn-type-brand btn-size-sm" type="button" data-drawer-action="save">保存</button>`;

  root.innerHTML = await TplToHtml.renderString(tpl_drawer, {
    id: "material-preview-drawer",
    title: "预览与编辑",
    placement: "end",
    body,
    footer,
  });

  const dialog = root.querySelector("dialog.vg-drawers") as HTMLDialogElement | null;
  const nameInput = root.querySelector('[data-field="name"]') as HTMLInputElement | null;
  const descInput = root.querySelector('[data-field="description"]') as HTMLTextAreaElement | null;
  const errorEl = root.querySelector('[data-role="error"]') as HTMLElement | null;
  const saveBtn = root.querySelector('[data-drawer-action="save"]') as HTMLButtonElement | null;
  let cleanupFont: (() => void) | null = null;
  const cleanup = () => {
    cleanupFont?.();
    cleanupFont = null;
  };
  const close = () => {
    cleanup();
    if (dialog?.open) dialog.close();
    else root.innerHTML = "";
  };

  dialog?.addEventListener("click", (event) => {
    if (event.target === dialog) close();
  });
  dialog?.addEventListener("close", () => {
    cleanup();
    root.innerHTML = "";
  });
  if (dialog) {
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }
  root.querySelectorAll("[data-drawer-close]").forEach((node) => {
    node.addEventListener("click", close);
  });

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
      // 修改后清空搜索缓存，并按当前搜索条件重新加载，确保能搜索到新名称/介绍
      invalidateSearchCache();
      close();
      await resetAndLoad();
    } catch (error) {
      console.error("保存素材信息失败:", error);
      if (errorEl) errorEl.textContent = "保存失败，请重试";
      saveBtn.disabled = false;
    }
  });

  if (model.mode === "font" && model.url) {
    cleanupFont = await bindFontPreview(root, model.url);
  }
}

/** 加载字体文件并绑定预览文字 / 字号控件；返回清理函数。 */
async function bindFontPreview(
  root: HTMLElement,
  url: string,
): Promise<(() => void) | null> {
  const sample = root.querySelector('[data-role="font-sample"]') as HTMLElement | null;
  const errorEl = root.querySelector('[data-role="font-error"]') as HTMLElement | null;
  if (!sample) return null;

  const family = `material-font-${++previewFontSeq}`;
  let face: FontFace | null = null;
  try {
    // 用 fetch 取二进制再交给 FontFace，避免静态服务未给字体设置
    // font/woff2 之类的 MIME 时浏览器拒绝加载。
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const buffer = await response.arrayBuffer();
    const font = new FontFace(family, buffer);
    const loaded = await font.load();
    document.fonts.add(loaded);
    face = loaded;
    sample.style.fontFamily = `"${family}", sans-serif`;
  } catch (error) {
    console.warn("加载字体预览失败:", error);
    if (errorEl) errorEl.textContent = "字体加载失败，字体文件可能不可用或格式不受支持";
    return null;
  }

  const sizeInput = root.querySelector('[data-role="font-size"]') as HTMLInputElement | null;
  const applySize = () => {
    sample.style.fontSize = `${Number(sizeInput?.value) || 40}px`;
  };
  applySize();
  sizeInput?.addEventListener("input", applySize);

  const textInput = root.querySelector('[data-role="font-text"]') as HTMLInputElement | null;
  textInput?.addEventListener("input", () => {
    sample.textContent = textInput.value || "Aa";
  });

  return () => {
    if (face) document.fonts.delete(face);
  };
}

async function openDeleteDialog(uuid: string) {
  const popup = document.getElementById("popup");
  if (!popup) return;

  const result = await openDialog(popup, {
    kind: "confirm",
    title: "删除确认",
    message: "确定删除素材吗？删除后将无法恢复。",
    danger: true,
  });
  if (!result.confirmed) return;

  try {
    await softDeleteMaterialFileByUuid(uuid);
    invalidateSearchCache();
    await resetAndLoad(); // 刷新列表
  } catch (error) {
    console.error("删除失败:", error);
    await showAlert("删除失败", "请重试");
  }
}

/** 页面内错误对话框，替代阻塞式 alert()。 */
async function showAlert(title: string, message: string): Promise<void> {
  const popup = document.getElementById("popup");
  if (popup) {
    await openDialog(popup, { kind: "alert", title, message });
    return;
  }
  const host = document.createElement("div");
  document.body.appendChild(host);
  await openDialog(host, { kind: "alert", title, message });
  host.remove();
}
