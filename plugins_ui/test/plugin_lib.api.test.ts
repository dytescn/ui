// test/plugin_lib.api.test.ts
// 验证 plugins_ui 的 API 层通过 WebSocket /soket 调用 plugin_lib 1.1.0 的
// 无前缀符号，并校验参数与返回值解包。

import {
  getPlugins,
  installPluginFromDir,
  removePlugin,
} from "../src/apis/plugins.ts";
import { getCategories } from "../src/apis/plugin_categories.ts";
import { setPluginLibCallForTest } from "../src/apis/plugin_lib.ts";

interface Call {
  lib: string;
  symbol: string;
  body: unknown;
}

const calls: Call[] = [];

const assertEquals = (actual: unknown, expected: unknown, message?: string) => {
  const left = JSON.stringify(actual);
  const right = JSON.stringify(expected);
  if (left !== right) {
    throw new Error(`${message ?? "assertEquals"}: ${left} !== ${right}`);
  }
};

const installMock = (responses: Record<string, unknown>) => {
  calls.length = 0;
  setPluginLibCallForTest((symbol, body) => {
    calls.push({ lib: "plugin_lib", symbol, body });
    return Promise.resolve({
      ok: true,
      code: 0,
      result: {
        code: 200,
        data: responses[symbol] ?? {},
        msg: "success",
      },
    });
  });
};

const resetMock = () => {
  setPluginLibCallForTest(null);
  calls.length = 0;
};

Deno.test("getPlugins 调用 get_plugins", async () => {
  installMock({
    get_plugins: { list: [], total: 0, page: 1, page_size: 20 },
  });
  try {
    const result = await getPlugins({ page: 2, page_size: 10, status: "published" });
    assertEquals(calls.at(-1), {
      lib: "plugin_lib",
      symbol: "get_plugins",
      body: { page: 2, page_size: 10, status: "published" },
    });
    assertEquals(result.total, 0);
  } finally {
    resetMock();
  }
});

Deno.test("getCategories 从 get_plugins 的 plugins_type 聚合", async () => {
  installMock({
    get_plugins: {
      list: [
        { uuid: "p1", plugins_type: "design" },
        { uuid: "p2", plugins_type: "design" },
        { uuid: "p3", plugins_type: "" },
      ],
      total: 3,
      page: 1,
      page_size: 100,
    },
  });
  try {
    const list = await getCategories();
    assertEquals(calls.at(-1)?.symbol, "get_plugins");
    assertEquals(list, [
      { uuid: "design", type_name: "design", count: 2 },
      { uuid: "未分类", type_name: "未分类", count: 1 },
    ]);
  } finally {
    resetMock();
  }
});

Deno.test("移除插件调用 delete_plugins", async () => {
  installMock({ delete_plugins: { plugin_uuid: "plugin-1", deleted: true } });
  try {
    await removePlugin("plugin-1");
    assertEquals(calls.at(-1), {
      lib: "plugin_lib",
      symbol: "delete_plugins",
      body: { plugin_uuid: "plugin-1" },
    });
  } finally {
    resetMock();
  }
});

Deno.test("按目录安装调用 install_plugin", async () => {
  installMock({
    install_plugin: { plugin_uuid: "plugin-1", name: "demo", version: "1.0.0" },
  });
  try {
    await installPluginFromDir("D:/plugins/demo");
    assertEquals(calls.at(-1), {
      lib: "plugin_lib",
      symbol: "install_plugin",
      body: { dir: "D:/plugins/demo" },
    });
  } finally {
    resetMock();
  }
});

Deno.test("plugin_lib 返回非 200 code 时抛出错误", async () => {
  setPluginLibCallForTest(() =>
    Promise.resolve({
      ok: true,
      code: 0,
      result: { code: 500201, data: {}, msg: "db error" },
    })
  );
  try {
    let failed = false;
    try {
      await getPlugins();
    } catch (error) {
      failed = /db error/.test((error as Error).message);
    }
    if (!failed) throw new Error("expected rejection");
  } finally {
    resetMock();
  }
});
