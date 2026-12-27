// src/route/mcp.ts
// MCP / FFI 能力页签：展示 plugin_lib.get_functions 返回的能力信息。
import {
  getAllFunctions,
  getAllPlugins,
  type PluginFunction,
  type PluginRecord,
} from "../apis/plugins.ts";
import type { Tpl } from "@funxdata/pages/tplstype";
import {
  tpl_accordion,
  tpl_drawer,
  tpl_page_empty,
  tpl_table,
} from "@funxdata/template/uicomps";

// deno-lint-ignore no-explicit-any
const TplToHtml = (globalThis as any)["TplToHtml"] as Tpl;

let mcpFunctions: PluginFunction[] = [];
let pluginNameByUuid = new Map<string, string>();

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

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const pluginLabel = (fn: PluginFunction): string => {
  const uuid = String(fn.plugin_uuid ?? "");
  return pluginNameByUuid.get(uuid) ?? (uuid || "—");
};

const formatJson = (value: unknown): string => {
  if (value === undefined || value === null || value === "") return "—";
  if (typeof value === "string") {
    try {
      return JSON.stringify(JSON.parse(value), null, 2);
    } catch {
      return value;
    }
  }
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
};

const jsonBlock = (title: string, value: unknown): string => `
  <div class="plugin-mcp-json">
    <p class="plugin-mcp-json-title">${escapeHtml(title)}</p>
    <pre class="plugin-mcp-json-pre">${escapeHtml(formatJson(value))}</pre>
  </div>`;

const detailHtml = (fn: PluginFunction): string => `
  <div class="vg-drawers-module">
    <div class="plugin-mcp-detail">
      <p class="plugin-mcp-desc">${escapeHtml(String(fn.description || "暂无描述"))}</p>
      <p class="plugin-mcp-meta">
        所属插件：${escapeHtml(pluginLabel(fn))}${
  fn.plugin_uuid ? `（${escapeHtml(String(fn.plugin_uuid))}）` : ""
}
      </p>
      <p class="plugin-mcp-meta">
        FFI 符号：<code class="plugin-mcp-code">${
  escapeHtml(String(fn.ffi_symbol || "—"))
}</code>
      </p>
      <p class="plugin-mcp-meta">
        是否参与 AI：${Number(fn.use_ai ?? 0) ? "是" : "否"} · 能力 UUID：${
  escapeHtml(String(fn.uuid || "—"))
}
      </p>
    </div>
    ${jsonBlock("入参 Schema（params_schema）", fn.params_schema)}
    ${jsonBlock("入参示例（params_example）", fn.params_example)}
    ${jsonBlock("返回 Schema（return_schema）", fn.return_schema)}
    ${jsonBlock("返回示例（return_example）", fn.return_example)}
  </div>`;

const openMcpDetail = async (fn: PluginFunction) => {
  const popup = document.getElementById("popup");
  const host = popup ?? document.createElement("div");
  if (!popup) document.body.appendChild(host);
  host.innerHTML = await TplToHtml.renderStringAsync(tpl_drawer, {
    id: "mcp-detail-drawer",
    title: `MCP 能力：${fn.title || fn.ffi_symbol || "未命名"}`,
    placement: "end",
    size: "lg",
    body: detailHtml(fn),
    footer:
      `<button class="vg-btn btn-size-sm" type="button" data-drawer-close>关闭</button>`,
  });
  const dialog = host.querySelector("dialog.vg-drawers") as HTMLDialogElement | null;
  const close = () => {
    if (dialog?.open) dialog.close();
    host.innerHTML = "";
    if (!popup) host.remove();
  };
  dialog?.addEventListener("click", (event) => {
    if (event.target === dialog) close();
  });
  dialog?.addEventListener("close", () => {
    host.innerHTML = "";
    if (!popup) host.remove();
  });
  host.querySelectorAll("[data-drawer-close]").forEach((node) => {
    node.addEventListener("click", close);
  });
  if (dialog) {
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }
};

/** 渲染 MCP / FFI 能力列表；返回 catalog-meta 文案。 */
export const renderMcpTab = async (
  node: HTMLElement,
  keyword = "",
): Promise<string> => {
  let functions: PluginFunction[];
  try {
    functions = await getAllFunctions();
  } catch (error) {
    node.innerHTML = await TplToHtml.renderStringAsync(tpl_page_empty, {
      empty: { title: "加载失败", description: `获取 MCP 能力失败：${errorMessage(error)}` },
    });
    return "";
  }
  const plugins = await getAllPlugins().catch(() => [] as PluginRecord[]);
  mcpFunctions = functions;
  pluginNameByUuid = new Map(
    plugins.map((item) => [String(item.uuid), String(item.name ?? item.uuid)]),
  );

  const kw = keyword.trim().toLowerCase();
  const filtered = kw
    ? functions.filter((fn) =>
      `${fn.title ?? ""} ${fn.ffi_symbol ?? ""} ${fn.description ?? ""} ${
        pluginLabel(fn)
      } ${fn.uuid ?? ""}`.toLowerCase().includes(kw)
    )
    : functions;

  const meta = `MCP / FFI 能力 · 共 ${functions.length} 个${
    kw ? ` · 匹配 ${filtered.length} 个` : ""
  }`;

  if (filtered.length === 0) {
    node.innerHTML = await TplToHtml.renderStringAsync(tpl_page_empty, {
      empty: kw
        ? {
          title: "没有匹配的结果",
          description: `没有找到与「${keyword.trim()}」匹配的 MCP 能力`,
        }
        : {
          title: "暂无 MCP 能力",
          description: "插件包提供 mcp.json 后，安装时会把能力写入 plugin_functions 表",
        },
    });
    return meta;
  }

  node.innerHTML = await TplToHtml.renderStringAsync(tpl_table, {
    columns: [
      { title: "能力" },
      { title: "FFI 符号" },
      { title: "所属插件" },
      { title: "AI", width: "tables-width-sm" },
      { title: "操作", width: "tables-width-sm" },
    ],
    rows: filtered.map((fn) => ({
      uuid: String(fn.uuid ?? ""),
      cells: [
        {
          html: `<div class="plugin-mcp-cell">
            <p class="plugin-mcp-cell-title">${
            escapeHtml(String(fn.title || "未命名能力"))
          }</p>
            <p class="plugin-mcp-cell-desc">${
            escapeHtml(String(fn.description || "—"))
          }</p>
          </div>`,
        },
        {
          html:
            `<code class="plugin-mcp-code is-block">${
              escapeHtml(String(fn.ffi_symbol || "—"))
            }</code>`,
        },
        { text: pluginLabel(fn) },
        { text: Number(fn.use_ai ?? 0) ? "是" : "否" },
        {
          html:
            `<button class="vg-btn btn-size-sm" type="button" data-mcp-detail="${
              escapeHtml(String(fn.uuid ?? ""))
            }">详情</button>`,
        },
      ],
    })),
    empty: "",
  });

  node.onclick = (event) => {
    const target = event.target as HTMLElement | null;
    const btn = target?.closest<HTMLElement>("[data-mcp-detail]");
    if (!btn?.dataset.mcpDetail) return;
    const fn = mcpFunctions.find((item) =>
      String(item.uuid ?? "") === btn.dataset.mcpDetail
    );
    if (fn) void openMcpDetail(fn);
  };

  return meta;
};

const mcpItemContentHtml = (fn: PluginFunction): string => `
  <div>
    <p class="plugin-mcp-side-desc">${escapeHtml(String(fn.description || "暂无描述"))}</p>
    <p class="plugin-mcp-meta">
      是否参与 AI：${Number(fn.use_ai ?? 0) ? "是" : "否"} · 能力 UUID：${
  escapeHtml(String(fn.uuid || "—"))
}
    </p>
    ${jsonBlock("入参 Schema（params_schema）", fn.params_schema)}
    ${jsonBlock("入参示例（params_example）", fn.params_example)}
    ${jsonBlock("返回 Schema（return_schema）", fn.return_schema)}
    ${jsonBlock("返回示例（return_example）", fn.return_example)}
  </div>`;

/** 插件详情抽屉的「MCP 信息（接口信息）」面板：按插件过滤能力，手风琴列出每个接口。 */
export const mountPluginMcpPane = async (
  root: HTMLElement,
  pluginUuid: string,
): Promise<void> => {
  const uuid = pluginUuid.trim();
  root.innerHTML = `<p class="plugin-mcp-loading">MCP 信息加载中…</p>`;

  let functions: PluginFunction[] = [];
  try {
    const all = await getAllFunctions();
    functions = all.filter((fn) => String(fn.plugin_uuid ?? "") === uuid);
  } catch (error) {
    root.innerHTML =
      `<p class="plugin-mcp-error">MCP 信息加载失败：${
        escapeHtml(errorMessage(error))
      }</p>`;
    return;
  }

  if (functions.length === 0) {
    root.innerHTML = `<div class="plugin-mcp-empty">
      <p class="plugin-mcp-empty-title">暂无 MCP 能力</p>
      <p class="plugin-mcp-empty-desc">插件包提供 mcp.json 并安装后，能力会写入 plugin_functions 表。</p>
    </div>`;
    return;
  }

  const items = functions.map((fn) => {
    const ffi = String(fn.ffi_symbol ?? "").trim();
    const useAI = Number(fn.use_ai ?? 0) === 1;
    return {
      key: String(fn.uuid ?? ffi),
      title: String(fn.title || ffi || "未命名能力"),
      desc: [
        ffi ? `FFI 符号：${ffi}` : "",
        useAI ? "参与 AI" : "",
      ].filter((part) => !!part).join(" · "),
      content: mcpItemContentHtml(fn),
      open: false,
    };
  });

  root.innerHTML = await TplToHtml.renderStringAsync(tpl_accordion, {
    key: "plugin-mcp",
    items,
  });

  root.querySelectorAll<HTMLElement>(".vg-accordion-li").forEach((li) => {
    const content = li.querySelector<HTMLElement>(".vg-accordion-content");
    if (content) content.hidden = !li.classList.contains("select");
  });
  root.querySelectorAll<HTMLElement>(".vg-accordion-title").forEach((title) => {
    title.addEventListener("click", () => {
      const li = title.closest<HTMLElement>(".vg-accordion-li");
      if (!li) return;
      const open = li.classList.toggle("select");
      title.setAttribute("aria-expanded", open ? "true" : "false");
      const content = li.querySelector<HTMLElement>(".vg-accordion-content");
      if (content) content.hidden = !open;
    });
  });
};
