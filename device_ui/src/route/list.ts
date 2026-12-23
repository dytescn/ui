// src/route/list.ts
import {
  tpl_device_card as card_tpl,
  tpl_device_form as device_form_tpl,
} from "@funxdata/template/uicomps";
import {
  createDevice,
  deleteDevice,
  DEVICE_TYPE_OPTIONS,
  deviceTypeLabel,
  getDevice,
  listDevices,
  updateDevice,
  type DeviceCreateInput,
  type DeviceListParams,
  type DeviceRecord,
} from "../apis/device.ts";
import {
  deviceChatMessage,
  deviceChatTitle,
  resolveDeviceDialogueId,
} from "../apis/chat.ts";
import { navigate } from "../utils/nav.ts";
import type { Tpl } from "@funxdata/pages/tplstype";
import {
  openDialog,
  tpl_drawer,
  tpl_page_empty,
} from "@funxdata/template/uicomps";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

/** 设备列表每页加载数量（device_lib 上限 200）。 */
const PAGE_SIZE = 20;

// 模块级筛选状态
let currentType = "";
let searchKeyword = "";

// 分页状态
let currentPage = 1;
let isLoading = false;
let hasMore = true;
let loadedCount = 0;
let deviceMap = new Map<string, DeviceRecord>();

/** 设备页作用域查询：SPA 切到其它页面后，全局事件不能落到别的页面同名容器。 */
function isDevicePageActive(): boolean {
  return !!document.querySelector('[data-page="device"]');
}

function getDeviceContainer(): HTMLElement | null {
  return document.querySelector(
    '[data-page="device"] #device-cards-content',
  ) as HTMLElement | null;
}

function getDeviceLoadMore(): HTMLElement | null {
  return document.querySelector(
    '[data-page="device"] #device-load-more',
  ) as HTMLElement | null;
}

/** 把设备记录整理成卡片展示所需字段。 */
function toCardView(device: DeviceRecord) {
  const ip = String(device.ip ?? "").trim();
  const port = Number(device.port ?? 0);
  const address = ip ? (port > 0 ? `${ip}:${port}` : ip) : "";
  const modelText = [device.brand, device.model]
    .map((item) => String(item ?? "").trim())
    .filter(Boolean)
    .join(" ");
  return {
    ...device,
    type_label: deviceTypeLabel(device.device_type),
    status_text: device.status === 1 ? "启用" : "停用",
    address,
    model_text: modelText,
  };
}

// 监听分类 / 搜索筛选事件（路由重新进入时先移除旧监听，避免叠加）
// deno-lint-ignore no-explicit-any
const g = globalThis as any;
if (g.__deviceFilterChangeHandler) {
  globalThis.removeEventListener("device-filter-change", g.__deviceFilterChangeHandler);
}
const onDeviceFilterChange = (e: Event) => {
  const detail = (e as CustomEvent).detail ?? {};
  let changed = false;
  if (typeof detail.keyword === "string" && detail.keyword !== searchKeyword) {
    searchKeyword = detail.keyword;
    changed = true;
  }
  if (typeof detail.device_type === "string" && detail.device_type !== currentType) {
    currentType = detail.device_type;
    changed = true;
  }
  if (changed) void resetAndLoad();
};
g.__deviceFilterChangeHandler = onDeviceFilterChange;
globalThis.addEventListener("device-filter-change", onDeviceFilterChange);

/** 重置状态并加载第一页。 */
async function resetAndLoad() {
  if (!getDeviceContainer()) return;
  currentPage = 1;
  hasMore = true;
  isLoading = false;
  loadedCount = 0;
  deviceMap = new Map();
  const container = getDeviceContainer();
  if (container) container.innerHTML = "";
  await loadDevices();
}

/** 更新底部「加载更多」提示。 */
function updateLoadMoreHint() {
  const el = getDeviceLoadMore();
  if (!el) return;
  if (isLoading) {
    el.innerHTML = `<span class="device-load-more-text">加载中…</span>`;
    return;
  }
  if (loadedCount === 0) {
    el.innerHTML = "";
    return;
  }
  if (hasMore) {
    el.innerHTML =
      `<button class="vg-btn btn-size-sm device-load-more-btn" type="button" data-action="load-more">` +
      `<i class="vg-icon icon-down" aria-hidden="true"></i><span>加载更多</span></button>` +
      `<span class="device-load-more-tip">或继续向下滚动自动加载</span>`;
  } else {
    el.innerHTML =
      `<span class="device-load-more-text">已加载全部 ${loadedCount} 台设备</span>`;
  }
}

/** 加载设备列表（分页）。 */
async function loadDevices() {
  const container = getDeviceContainer();
  if (!container) return;
  if (isLoading || !hasMore) return;

  isLoading = true;
  updateLoadMoreHint();

  try {
    const params: DeviceListParams = { page: currentPage, page_size: PAGE_SIZE };
    if (searchKeyword.trim()) params.keyword = searchKeyword.trim();
    if (currentType) params.device_type = currentType;

    const result = await listDevices(params);
    const list = result.list;

    if (list.length === 0) {
      hasMore = false;
      if (currentPage === 1) {
        loadedCount = 0;
        deviceMap = new Map();
        const filtered = !!searchKeyword.trim() || !!currentType;
        container.innerHTML = await TplToHtml.renderString(tpl_page_empty, {
          empty: filtered
            ? {
              title: "没有匹配的设备",
              description: "请尝试调整搜索关键词或设备分类",
            }
            : {
              title: "暂无设备",
              description: "点击「添加设备」绑定第一台设备",
            },
        });
      }
      return;
    }

    for (const device of list) {
      deviceMap.set(device.uuid, device);
    }

    const html = await TplToHtml.renderString(card_tpl, {
      lists: list.map(toCardView),
    });
    container.insertAdjacentHTML("beforeend", html);

    loadedCount += list.length;
    if (list.length < PAGE_SIZE || loadedCount >= result.total) {
      hasMore = false;
    } else {
      currentPage++;
    }
  } catch (error) {
    console.error("加载设备列表失败:", error);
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

/** 任意滚动容器触底加载（与 material_ui 一致，覆盖 #app / 文档 / 视口）。 */
function onDeviceScroll(event?: Event) {
  if (!isDevicePageActive()) return;
  if (isLoading || !hasMore) return;
  const target = event?.target instanceof HTMLElement ? event.target : null;
  const candidates: (HTMLElement | null)[] = [
    target,
    document.getElementById("app") as HTMLElement | null,
    document.querySelector(
      '[data-page="device"] .tpl-page-body',
    ) as HTMLElement | null,
    getDeviceContainer(),
    document.scrollingElement as HTMLElement | null,
    document.documentElement,
  ];
  for (const el of candidates) {
    if (el && isNearBottom(el)) {
      void loadDevices();
      return;
    }
  }
  if (
    globalThis.innerHeight + globalThis.scrollY >=
      document.documentElement.scrollHeight - 240
  ) {
    void loadDevices();
  }
}

/** 设备列表初始化入口。 */
export const device_list = async () => {
  const container = getDeviceContainer();
  if (!container) return;

  // 卡片操作：事件委托（管理 / 编辑 / 删除）
  container.onclick = async (event) => {
    const target = event.target as HTMLElement | null;
    const actionEl = target?.closest("[data-action]") as HTMLElement | null;
    if (!actionEl) return;
    const action = actionEl.getAttribute("data-action") || "";
    const card = actionEl.closest(".device-card") as HTMLElement | null;
    const uuid = card?.getAttribute("data-uuid") || "";
    if (!uuid) return;
    if (action === "manage") {
      event.stopPropagation();
      await openDeviceChat(uuid);
    } else if (action === "edit") {
      event.stopPropagation();
      await openDeviceDrawer(uuid);
    } else if (action === "delete") {
      event.stopPropagation();
      await openDeleteDialog(uuid);
    }
  };

  // 添加设备按钮
  const addBtn = document.querySelector(
    '[data-page="device"] [data-action="device_add"]',
  ) as HTMLButtonElement | null;
  if (addBtn) {
    addBtn.onclick = () => {
      void openDeviceDrawer(null);
    };
  }

  // 底部「加载更多」提示点击
  const loadMoreEl = getDeviceLoadMore();
  if (loadMoreEl) {
    loadMoreEl.onclick = (event) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-action="load-more"]')) {
        void loadDevices();
      }
    };
  }

  // 全局滚动监听：同时覆盖 #app / 文档 / 窗口滚动
  if (g.__deviceScrollHandler) {
    document.removeEventListener("scroll", g.__deviceScrollHandler, true);
    globalThis.removeEventListener("scroll", g.__deviceScrollHandler);
  }
  g.__deviceScrollHandler = onDeviceScroll;
  document.addEventListener("scroll", onDeviceScroll, true);
  globalThis.addEventListener("scroll", onDeviceScroll);

  await resetAndLoad();
};

/** 点击「管理」：复用已有设备对话；没有才带 autoSend 新建对话。 */
let openingChat = false;
async function openDeviceChat(uuid: string) {
  if (openingChat) return;
  openingChat = true;
  let device = deviceMap.get(uuid);
  try {
    if (!device) {
      device = await getDevice({ uuid });
    }
    const deviceUuid = encodeURIComponent(device.uuid || uuid);
    const title = encodeURIComponent(deviceChatTitle(device));
    const dialogueId = await resolveDeviceDialogueId(device);
    if (dialogueId) {
      // 带 device 参数，chat_ui 据此启用设备管理上下文与 bash_exec 执行链。
      navigate(
        `/chat?uid=${encodeURIComponent(dialogueId)}&device=${deviceUuid}&title=${title}`,
      );
    } else {
      navigate(
        `/chat?device=${deviceUuid}&title=${title}&autoSend=${
          encodeURIComponent(deviceChatMessage(device))
        }`,
      );
    }
  } catch (error) {
    console.warn("查找设备对话失败，改为新建对话:", error);
    const fallback: DeviceRecord = device ??
      ({ uuid, name: uuid } as DeviceRecord);
    navigate(
      `/chat?device=${encodeURIComponent(fallback.uuid || uuid)}&title=${
        encodeURIComponent(deviceChatTitle(fallback))
      }&autoSend=${encodeURIComponent(deviceChatMessage(fallback))}`,
    );
  } finally {
    openingChat = false;
  }
}

function deviceTypeOptions(current?: string) {
  const list = [...DEVICE_TYPE_OPTIONS];
  const value = String(current ?? "").trim();
  if (value && !list.some((item) => item.value === value)) {
    list.push({ value, label: value });
  }
  return list;
}

/** 打开设备抽屉：传入 uuid 为编辑，否则为添加（绑定）。 */
async function openDeviceDrawer(uuid: string | null) {
  const root = (document.getElementById("device-drawer-root") ??
    document.body) as HTMLElement;

  let device: DeviceRecord | null = null;
  let originalPassword = "";
  let hasSavedPassword = false;
  if (uuid) {
    try {
      // reveal_password: true：编辑时取回明文密码回填表单（device_get 默认仍脱敏）。
      device = await getDevice({ uuid, reveal_password: true });
    } catch (error) {
      device = deviceMap.get(uuid) ?? null;
      if (!device) {
        console.error("获取设备详情失败:", error);
        await showAlert("设备不存在", "请刷新后重试");
        return;
      }
    }
    const saved = typeof device.password === "string" ? device.password : "";
    // 旧版 device_lib 返回 `****` 脱敏值时不当作明文回填，只提示已设置密码。
    hasSavedPassword = saved !== "";
    originalPassword = saved !== "****" ? saved : "";
  }

  const isEdit = !!device;
  const body = await TplToHtml.renderString(device_form_tpl, {
    name: device?.name ?? "",
    device_type: String(device?.device_type ?? "other") || "other",
    type_options: deviceTypeOptions(device?.device_type),
    brand: device?.brand ?? "",
    model: device?.model ?? "",
    serial_number: device?.serial_number ?? "",
    location: device?.location ?? "",
    ip: device?.ip ?? "",
    protocol: device?.protocol ?? "",
    port: device?.port ? String(device.port) : "",
    account: device?.account ?? "",
    password: originalPassword,
    password_placeholder: isEdit
      ? hasSavedPassword
        ? "点击右侧按钮显示或修改密码"
        : "未设置密码，可在此填写"
      : "可选",
    status: String(device?.status ?? 1),
    description: device?.description ?? "",
    remark: device?.remark ?? "",
  });
  const footer =
    `<button class="vg-btn btn-size-sm" type="button" data-drawer-action="cancel">取消</button>` +
    `<button class="vg-btn btn-type-brand btn-size-sm" type="button" data-drawer-action="save">` +
    `${isEdit ? "保存" : "添加设备"}</button>`;

  root.innerHTML = await TplToHtml.renderString(tpl_drawer, {
    id: "device-edit-drawer",
    title: isEdit ? "编辑设备" : "添加设备",
    placement: "end",
    body,
    footer,
  });

  const dialog = root.querySelector("dialog.vg-drawers") as HTMLDialogElement | null;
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
  cancelBtn?.addEventListener("click", close);

  const fieldEl = (field: string) =>
    root.querySelector(`[data-field="${field}"]`) as
      | HTMLInputElement
      | HTMLTextAreaElement
      | HTMLSelectElement
      | null;
  const fieldValue = (field: string) => (fieldEl(field)?.value ?? "").trim();

  // 密码显示 / 隐藏按钮：切换 input type 与眼睛图标，默认保持密文。
  const passwordInput = fieldEl("password") as HTMLInputElement | null;
  const passwordToggle = root.querySelector(
    '[data-role="password-toggle"]',
  ) as HTMLButtonElement | null;
  const setPasswordVisible = (visible: boolean) => {
    if (passwordInput) passwordInput.type = visible ? "text" : "password";
    if (!passwordToggle) return;
    const label = visible ? "隐藏密码" : "显示密码";
    passwordToggle.setAttribute("aria-label", label);
    passwordToggle.setAttribute("title", label);
    passwordToggle.setAttribute("aria-pressed", visible ? "true" : "false");
    const icon = passwordToggle.querySelector("i.vg-icon");
    if (icon) icon.className = `vg-icon ${visible ? "icon-eye-off" : "icon-eye"}`;
  };
  passwordToggle?.addEventListener("click", () => {
    setPasswordVisible(passwordInput?.type === "password");
  });

  saveBtn?.addEventListener("click", async () => {
    if (saveBtn.disabled) return;
    const setError = (message: string) => {
      if (errorEl) errorEl.textContent = message;
    };

    const name = fieldValue("name");
    if (!name) {
      setError("设备名称不能为空");
      fieldEl("name")?.focus();
      return;
    }

    const ip = fieldValue("ip");
    if (ip && /\s/.test(ip)) {
      setError("IP 或主机名不能包含空白");
      fieldEl("ip")?.focus();
      return;
    }

    const portRaw = fieldValue("port");
    let port = 0;
    if (portRaw !== "") {
      const parsed = Number(portRaw);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 65535) {
        setError("端口需为 0–65535 的整数");
        fieldEl("port")?.focus();
        return;
      }
      port = parsed;
    }

    const status = fieldValue("status") === "0" ? 0 : 1;
    const password = fieldEl("password")?.value ?? "";

    const payload: DeviceCreateInput = {
      name,
      device_type: fieldValue("device_type") || "other",
      brand: fieldValue("brand"),
      model: fieldValue("model"),
      serial_number: fieldValue("serial_number"),
      location: fieldValue("location"),
      ip,
      protocol: fieldValue("protocol"),
      port,
      account: fieldValue("account"),
      status,
      description: fieldValue("description"),
      remark: fieldValue("remark"),
    };
    // 密码未修改（留空或与回填值相同）不提交；新建或输入了新密码才提交。
    if (password && password !== originalPassword) payload.password = password;

    saveBtn.disabled = true;
    setError("");
    try {
      if (isEdit && device) {
        await updateDevice({ uuid: device.uuid, ...payload });
      } else {
        await createDevice(payload);
      }
      close();
      await resetAndLoad();
    } catch (error) {
      console.error("保存设备失败:", error);
      const detail = error instanceof Error && error.message
        ? `：${error.message}`
        : "";
      setError(`保存失败${detail || "，请重试"}`);
      saveBtn.disabled = false;
    }
  });

  fieldEl("name")?.focus();
}

async function openDeleteDialog(uuid: string) {
  const popup = document.getElementById("popup");
  if (!popup) return;
  const device = deviceMap.get(uuid);
  const label = device?.name ? `「${device.name}」` : "该设备";

  const result = await openDialog(popup, {
    kind: "confirm",
    title: "删除设备",
    message: `确定删除设备${label}吗？删除后列表中将不再显示。`,
    danger: true,
  });
  if (!result.confirmed) return;

  try {
    await deleteDevice({ uuid });
    await resetAndLoad();
  } catch (error) {
    console.error("删除设备失败:", error);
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
