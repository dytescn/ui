// src/route/taskflow.ts
// 任务流（taskflow）页签：画布编辑 + 节点配置，数据对接 plugin_lib 的
// get_taskflow / update_taskflow（designdb taskflow 单文档 taskflows 数组）。
import {
  getAllFunctions,
  getAllPlugins,
  getTaskflow,
  updateTaskflow,
  type PluginFunction,
  type PluginRecord,
  type TaskflowRecord,
} from "../apis/plugins.ts";
import type { Tpl } from "@funxdata/pages/tplstype";
import { taskflows_tpl } from "@funxdata/template/uitpl";
import { tpl_page_empty } from "@funxdata/template/uicomps";
import { bindMarkdownEditors } from "../utils/markdown_editor.ts";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

interface TfRow {
  key: string;
  plugin_uuid: string;
  plugin_name: string;
  ffi_symbol: string;
  desc: string;
  useAI: boolean;
  hadUseAI: boolean;
  extra: Record<string, unknown>;
}

interface TaskflowScope {
  uuid: string;
  name: string;
}

let rows: TfRow[] = [];
let selectedKey = "";
let pluginList: PluginRecord[] = [];
let functionList: PluginFunction[] = [];
let keySeq = 0;
/** 非空表示在插件详情抽屉内编辑：仅处理当前插件的任务流，保存时合并其它插件记录。 */
let scope: TaskflowScope | null = null;
let otherRecords: TaskflowRecord[] = [];

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const escapeHtml = (text: string): string =>
  text.replace(
    /[&<>"']/g,
    (ch) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[ch] as string,
  );

const nextKey = (): string => `tf-${++keySeq}`;

const str = (value: unknown): string =>
  typeof value === "string" ? value.trim() : value == null ? "" : String(value);

/** 判定任务流记录是否属于当前插件作用域（兼容旧字段 uuid / name / 无 uuid 时按名称）。 */
const recordMatchesScope = (item: TaskflowRecord): boolean => {
  if (!scope) return false;
  const raw = item as Record<string, unknown>;
  const uuid = str(raw.plugin_uuid ?? raw.uuid);
  if (uuid) return uuid === scope.uuid;
  return str(raw.plugin_name ?? raw.name) === scope.name;
};

const toRow = (item: Record<string, unknown>): TfRow => {
  const raw: Record<string, unknown> = { ...item };
  const hadUseAI = "use_ai" in raw || "useAI" in raw;
  const useAI = Number(raw.use_ai ?? 0) === 1 || raw.useAI === true;
  const row: TfRow = {
    key: nextKey(),
    plugin_uuid: str(raw.plugin_uuid ?? raw.uuid),
    plugin_name: str(raw.plugin_name ?? raw.name),
    ffi_symbol: str(raw.ffi_symbol ?? raw.callback ?? raw.method ?? raw.uid),
    desc: str(raw.desc),
    useAI,
    hadUseAI,
    extra: {},
  };
  delete raw.plugin_uuid;
  delete raw.plugin_name;
  delete raw.desc;
  delete raw.ffi_symbol;
  delete raw.uuid;
  delete raw.name;
  delete raw.callback;
  delete raw.method;
  delete raw.uid;
  delete raw.use_ai;
  delete raw.useAI;
  row.extra = raw;
  return row;
};

const pluginUuidByName = (): Map<string, string> =>
  new Map(
    pluginList
      .filter((item) => item.name)
      .map((item) => [String(item.name).trim().toLowerCase(), String(item.uuid)]),
  );

const methodOptions = (): string[] => {
  const seen = new Set<string>();
  const list: string[] = [];
  const push = (value: string) => {
    const text = value.trim();
    if (!text || seen.has(text)) return;
    seen.add(text);
    list.push(text);
  };
  functionList.forEach((fn) => push(String(fn.ffi_symbol ?? "")));
  rows.forEach((row) => push(row.ffi_symbol));
  if (list.length === 0) push("post_chat");
  return list;
};

const pluginOptions = (): string[] => {
  if (scope) return [scope.name];
  const seen = new Set<string>();
  const list: string[] = [];
  const push = (value: string) => {
    const text = value.trim();
    if (!text || seen.has(text)) return;
    seen.add(text);
    list.push(text);
  };
  pluginList.forEach((item) => push(String(item.name ?? "")));
  rows.forEach((row) => push(row.plugin_name));
  return list;
};

const nodeDesc = (row: TfRow): string => {
  const parts = [row.ffi_symbol, row.useAI ? "AI" : ""].filter((item) => !!item);
  return parts.join(" · ") || "—";
};

const updateNodeCard = (root: HTMLElement, row: TfRow) => {
  const card = root.querySelector<HTMLElement>(
    `[data-taskflow-node="${row.key}"]`,
  );
  if (!card) return;
  const nameEl = card.querySelector<HTMLElement>('[data-role="node-name"]');
  if (nameEl) nameEl.textContent = row.plugin_name || "未选择插件";
  const descEl = card.querySelector<HTMLElement>('[data-role="node-desc"]');
  if (descEl) descEl.textContent = nodeDesc(row);
};

const setStatus = (root: HTMLElement, text: string, isError = false) => {
  const status = root.querySelector<HTMLElement>('[data-role="taskflow-status"]');
  if (!status) return;
  status.hidden = !text;
  status.classList.toggle("is-error", Boolean(text) && isError);
  status.textContent = text;
};

const selectStep = (root: HTMLElement, key: string) => {
  selectedKey = key;
  root.querySelectorAll<HTMLElement>("[data-taskflow-node]").forEach((card) => {
    card.classList.toggle("select", card.dataset.taskflowNode === key);
  });
  root.querySelectorAll<HTMLElement>("[data-taskflow-panel-step]").forEach((panel) => {
    panel.hidden = panel.dataset.taskflowPanelStep !== key;
  });
  const canvas = root.querySelector<HTMLElement>("[data-taskflow-canvas]");
  if (canvas) canvas.dataset.taskflowSelected = key;
};

const layoutCanvas = (root: HTMLElement) => {
  const canvas = root.querySelector<HTMLElement>("[data-taskflow-canvas]");
  if (!canvas) return;
  const nodes = Array.from(
    canvas.querySelectorAll<HTMLElement>("[data-taskflow-node]"),
  );
  if (!nodes.length) return;
  const GAP = 40;
  const START_X = 20;
  const START_Y = 56;
  const positions = new Map<
    string,
    { x: number; y: number; w: number; h: number }
  >();
  let cursorRight = START_X;
  let maxBottom = START_Y;

  nodes.forEach((card, index) => {
    const width = card.offsetWidth || 176;
    const height = card.offsetHeight || 64;
    const x = START_X + index * (width + GAP);
    const y = START_Y;
    card.style.left = `${x}px`;
    card.style.top = `${y}px`;
    positions.set(card.dataset.taskflowNode || "", {
      x,
      y,
      w: width,
      h: height,
    });
    cursorRight = Math.max(cursorRight, x + width);
    maxBottom = Math.max(maxBottom, y + height);
  });

  const canvasWidth = cursorRight + START_X;
  const canvasHeight = Math.max(208, maxBottom + 40);
  canvas.style.minHeight = `${canvasHeight}px`;
  const nodesLayer = canvas.querySelector<HTMLElement>(".tpl-taskflow-nodes");
  if (nodesLayer) {
    nodesLayer.style.minWidth = `${canvasWidth}px`;
    nodesLayer.style.minHeight = `${canvasHeight}px`;
  }

  const svg = canvas.querySelector<SVGSVGElement>("[data-taskflow-edges]");
  if (!svg) return;
  svg.innerHTML = "";
  svg.setAttribute("width", String(canvasWidth));
  svg.setAttribute("height", String(canvasHeight));

  let edges = Array.from(
    canvas.querySelectorAll<HTMLElement>("[data-taskflow-edge]"),
  ).map((edge) => ({
    source: edge.dataset.source || "",
    target: edge.dataset.target || "",
  })).filter((edge) => edge.source && edge.target);
  if (!edges.length) {
    const keys = nodes.map((card) => card.dataset.taskflowNode || "");
    edges = keys.slice(1).map((key, index) => ({
      source: keys[index],
      target: key,
    }));
  }

  for (const edge of edges) {
    const source = positions.get(edge.source);
    const target = positions.get(edge.target);
    if (!source || !target) continue;
    const x1 = source.x + source.w;
    const y1 = source.y + source.h / 2;
    const x2 = target.x;
    const y2 = target.y + target.h / 2;
    const dx = Math.max(28, Math.abs(x2 - x1) / 2);
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute(
      "d",
      `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`,
    );
    path.setAttribute("class", "tpl-taskflow-edge");
    svg.appendChild(path);
  }
};

const buildTaskflowRecords = (root: HTMLElement): TaskflowRecord[] | null => {
  const uuidByName = pluginUuidByName();
  const records: TaskflowRecord[] = [];
  for (let index = 0; index < rows.length; index++) {
    const row = rows[index];
    const label = `步骤 ${index + 1}`;
    const pluginName = scope ? scope.name : row.plugin_name.trim();
    const ffiSymbol = row.ffi_symbol.trim();
    const desc = row.desc.trim();
    if (!pluginName) {
      setStatus(root, `${label}：请填写插件名称`, true);
      selectStep(root, row.key);
      return null;
    }
    let pluginUuid = scope ? scope.uuid : row.plugin_uuid.trim();
    if (!pluginUuid && !scope) {
      pluginUuid = uuidByName.get(pluginName.toLowerCase()) ?? "";
    }
    if (!pluginUuid) {
      setStatus(
        root,
        `${label}：未找到插件「${pluginName}」，请从插件候选中选择已有插件`,
        true,
      );
      selectStep(root, row.key);
      return null;
    }
    if (!ffiSymbol) {
      setStatus(root, `${label}：请选择 FFI 符号（回调方法）`, true);
      selectStep(root, row.key);
      return null;
    }
    if (!desc) {
      setStatus(root, `${label}：请填写流程说明（desc）`, true);
      selectStep(root, row.key);
      return null;
    }
    const extra: Record<string, unknown> = { ...row.extra };
    if (row.hadUseAI) extra.use_ai = row.useAI ? 1 : 0;
    records.push({
      ...extra,
      plugin_uuid: pluginUuid,
      plugin_name: pluginName,
      desc,
      ffi_symbol: ffiSymbol,
    });
  }
  return records;
};

const saveTaskflow = async (root: HTMLElement) => {
  const buttons = root.querySelectorAll<HTMLElement>('[data-action="save-taskflow"]');
  buttons.forEach((btn) => btn.classList.add("disabled"));
  setStatus(root, "正在保存…");
  try {
    const records = buildTaskflowRecords(root);
    if (!records) {
      buttons.forEach((btn) => btn.classList.remove("disabled"));
      return;
    }
    const payload = scope ? [...otherRecords, ...records] : records;
    const result = await updateTaskflow(payload);
    const savedAll = (Array.isArray(result?.taskflows)
      ? result.taskflows
      : payload) as TaskflowRecord[];
    if (scope) {
      otherRecords = savedAll.filter((item) => !recordMatchesScope(item));
      const mine = savedAll.filter((item) => recordMatchesScope(item));
      await renderTaskflowContent(root, mine);
      setStatus(
        root,
        mine.length ? `已保存 ${mine.length} 个当前插件任务流` : "已保存：当前插件暂无任务流",
      );
    } else {
      await renderTaskflowContent(root, savedAll);
      setStatus(root, `已保存 ${savedAll.length} 个任务流`);
    }
  } catch (error) {
    setStatus(root, `保存失败：${errorMessage(error)}`, true);
    buttons.forEach((btn) => btn.classList.remove("disabled"));
  }
};

const renderTaskflowContent = async (
  root: HTMLElement,
  nextRows?: TfRow[] | TaskflowRecord[],
) => {
  if (nextRows) {
    const previousSelected = selectedKey;
    rows = (nextRows as Array<Record<string, unknown>>).map((item) =>
      "key" in item && "extra" in item
        ? (item as unknown as TfRow)
        : toRow(item)
    );
    selectedKey =
      rows.find((row) => row.key === previousSelected)?.key ?? rows[0]?.key ?? "";
  }
  if (scope) {
    rows.forEach((row) => {
      row.plugin_uuid = scope!.uuid;
      row.plugin_name = scope!.name;
    });
  }

  const html = await TplToHtml.renderStringAsync(taskflows_tpl, {
    title: scope ? `${scope.name} 的任务流` : "任务流",
    subtitle: scope
      ? "仅显示当前插件的任务流条目，保存时与其它插件的任务流合并写回 designdb"
      : "任务流保存在 designdb（taskflow 集合），对话命中插件后按配置运行",
    pluginOptions: pluginOptions(),
    methodOptions: methodOptions(),
    selectedStep: selectedKey,
    runAction: false,
    steps: rows.map((row) => {
      if (!row.ffi_symbol) row.ffi_symbol = methodOptions()[0] || "post_chat";
      return {
        key: row.key,
        plugin: row.plugin_name,
        method: row.ffi_symbol,
        useAI: row.useAI,
        params: row.desc,
      };
    }),
  });

  const host = document.createElement("div");
  host.innerHTML = html;
  const page = host.firstElementChild as HTMLElement | null;
  root.innerHTML = "";
  if (!page) {
    root.innerHTML = html;
    return;
  }
  const datalist = page.querySelector("datalist");
  if (datalist) root.appendChild(datalist);
  const header = page.querySelector<HTMLElement>(".tpl-page-header");
  if (header) {
    if (scope) {
      header.querySelector<HTMLElement>(".tpl-page-heading")?.remove();
    }
    root.appendChild(header);
  }
  const status = document.createElement("p");
  status.dataset.role = "taskflow-status";
  status.className = "plugin-taskflow-status";
  status.hidden = true;
  root.appendChild(status);
  const body = page.querySelector<HTMLElement>(".tpl-page-body");
  if (body) root.appendChild(body);

  // 节点选中与配置面板切换
  root.querySelectorAll<HTMLElement>("[data-taskflow-node]").forEach((card) => {
    card.addEventListener("click", (event) => {
      if ((event.target as Element | null)?.closest?.("[data-action]")) return;
      selectStep(root, card.dataset.taskflowNode || "");
    });
  });

  // 页头操作
  root.querySelectorAll<HTMLElement>('[data-action="delete-taskflow-step"]')
    .forEach((btn) => {
      btn.addEventListener("click", (event) => {
        event.stopPropagation();
        const key = btn.dataset.key || btn.dataset.taskflowKey || "";
        if (!key) return;
        rows = rows.filter((row) => row.key !== key);
        if (selectedKey === key) selectedKey = rows[0]?.key || "";
        void renderTaskflowContent(root);
      });
    });
  root.querySelectorAll<HTMLElement>('[data-action="add-taskflow-step"]')
    .forEach((btn) => {
      btn.addEventListener("click", () => {
        const row: TfRow = {
          key: nextKey(),
          plugin_uuid: scope ? scope.uuid : "",
          plugin_name: scope ? scope.name : "",
          ffi_symbol: methodOptions()[0] || "post_chat",
          desc: "",
          useAI: false,
          hadUseAI: false,
          extra: {},
        };
        rows.push(row);
        selectedKey = row.key;
        void renderTaskflowContent(root);
      });
    });
  root.querySelectorAll<HTMLElement>('[data-action="save-taskflow"]')
    .forEach((btn) => {
      btn.addEventListener("click", () => {
        void saveTaskflow(root);
      });
    });

  // 节点配置字段：输入变化同步到 rows 与节点卡片
  root.querySelectorAll<HTMLElement>("[data-taskflow-panel-step]").forEach((panel) => {
    const key = panel.dataset.taskflowPanelStep || "";
    const row = rows.find((item) => item.key === key);
    if (!row) return;
    const pluginInput = panel.querySelector<HTMLInputElement>(
      '[data-step-field="plugin"]',
    );
    if (pluginInput && scope) {
      pluginInput.value = scope.name;
      pluginInput.readOnly = true;
      pluginInput.removeAttribute("list");
      pluginInput.title = "当前插件固定";
    }
    pluginInput?.addEventListener("input", () => {
      if (scope) {
        pluginInput.value = scope.name;
        row.plugin_name = scope.name;
        row.plugin_uuid = scope.uuid;
        updateNodeCard(root, row);
        return;
      }
      row.plugin_name = pluginInput.value;
      row.plugin_uuid = "";
      const matched = pluginUuidByName().get(pluginInput.value.trim().toLowerCase());
      if (matched) row.plugin_uuid = matched;
      updateNodeCard(root, row);
    });
    const methodSelect = panel.querySelector<HTMLSelectElement>(
      '[data-step-field="method"]',
    );
    methodSelect?.addEventListener("change", () => {
      row.ffi_symbol = methodSelect.value;
      updateNodeCard(root, row);
    });
    const useAIInput = panel.querySelector<HTMLInputElement>(
      '[data-step-field="useAI"]',
    );
    useAIInput?.addEventListener("change", () => {
      row.useAI = useAIInput.checked;
      updateNodeCard(root, row);
    });
  });

  bindMarkdownEditors(root, {
    onInput: (value, editor) => {
      const key = editor.closest<HTMLElement>("[data-taskflow-panel-step]")
        ?.dataset.taskflowPanelStep || "";
      const row = rows.find((item) => item.key === key);
      if (row) row.desc = value;
    },
    onSave: () => {
      void saveTaskflow(root);
    },
  });

  if (selectedKey) selectStep(root, selectedKey);
  layoutCanvas(root);
};

/** 渲染任务流页签（重新从 plugin_lib 读取 taskflow）；返回 catalog-meta 文案。 */
export const renderTaskflowTab = async (
  root: HTMLElement,
): Promise<string> => {
  scope = null;
  otherRecords = [];
  try {
    const [taskflowResult, plugins, functions] = await Promise.all([
      getTaskflow(),
      getAllPlugins().catch(() => [] as PluginRecord[]),
      getAllFunctions().catch(() => [] as PluginFunction[]),
    ]);
    pluginList = plugins;
    functionList = functions;
    const rawList = Array.isArray(taskflowResult?.taskflows)
      ? taskflowResult.taskflows
      : [];
    rows = rawList.map((item) => toRow(item as Record<string, unknown>));
    selectedKey = rows[0]?.key ?? "";
    await renderTaskflowContent(root, rows);
    return `任务流 · 共 ${rows.length} 个步骤 · 变更后点击「保存」写入 designdb`;
  } catch (error) {
    root.innerHTML = await TplToHtml.renderStringAsync(tpl_page_empty, {
      empty: {
        title: "任务流加载失败",
        description: errorMessage(error),
      },
    });
    return "";
  }
};

/**
 * 插件详情抽屉的「Taskflow 信息（任务流）」面板：
 * 仅加载并编辑当前插件的任务流条目，保存时与其它插件记录合并后写回。
 */
export const renderPluginTaskflowPane = async (
  root: HTMLElement,
  plugin: { uuid: string; name?: string },
): Promise<void> => {
  const uuid = String(plugin.uuid ?? "").trim();
  const name = String(plugin.name ?? uuid).trim() || uuid;
  scope = { uuid, name };
  otherRecords = [];
  pluginList = [{ uuid, name }];
  rows = [];
  selectedKey = "";
  root.innerHTML = `<p class="plugin-taskflow-note">任务流加载中…</p>`;
  try {
    const [taskflowResult, functions] = await Promise.all([
      getTaskflow(),
      getAllFunctions().catch(() => [] as PluginFunction[]),
    ]);
    functionList = functions.filter((fn) =>
      String(fn.plugin_uuid ?? "") === uuid
    );
    const all = (Array.isArray(taskflowResult?.taskflows)
      ? taskflowResult.taskflows
      : []) as TaskflowRecord[];
    otherRecords = all.filter((item) => !recordMatchesScope(item));
    const mine = all.filter((item) => recordMatchesScope(item));
    rows = mine.map((item) => {
      const row = toRow(item as Record<string, unknown>);
      row.plugin_uuid = uuid;
      row.plugin_name = name;
      return row;
    });
    selectedKey = rows[0]?.key ?? "";
    await renderTaskflowContent(root, rows);
  } catch (error) {
    root.innerHTML =
      `<p class="plugin-taskflow-note is-error">任务流加载失败：${
        escapeHtml(errorMessage(error))
      }</p>`;
  }
};

/** 仅当插件列表刷新时保持当前画布内容，不重复加载。 */
export const refreshTaskflowFromRows = async (root: HTMLElement) => {
  await renderTaskflowContent(root, rows);
};
