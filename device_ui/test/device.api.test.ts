// test/device.api.test.ts
// 验证 device_ui 的 API 层：
// - device_lib 通过 /device_lib（Content-Type: application/libary，FFI-Symbol 短名）调用与返回解包
// - chatllm 设备对话标题 / 首条消息 / 按标题查找

import {
  createDevice,
  deleteDevice,
  DeviceLibError,
  deviceTypeLabel,
  getDevice,
  listDevices,
  updateDevice,
} from "../src/apis/device.ts";
import {
  deviceChatMessage,
  deviceChatTitle,
  findDeviceDialogue,
  resolveDeviceDialogueId,
  setChatCallForTest,
} from "../src/apis/chat.ts";

const assertEquals = (actual: unknown, expected: unknown, message?: string) => {
  const left = JSON.stringify(actual);
  const right = JSON.stringify(expected);
  if (left !== right) {
    throw new Error(`${message ?? "assertEquals"}: ${left} !== ${right}`);
  }
};

interface FetchCall {
  url: string;
  method?: string;
  headers: Record<string, string>;
  body: unknown;
}

const originalFetch = globalThis.fetch;
const fetchCalls: FetchCall[] = [];

interface MockResponse {
  status?: number;
  json: unknown;
}

const installFetchMock = (
  handler: (symbol: string, body: unknown) => MockResponse,
) => {
  fetchCalls.length = 0;
  globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const headers: Record<string, string> = {};
    const rawHeaders = init?.headers as Record<string, string> | undefined;
    if (rawHeaders) {
      for (const [key, value] of Object.entries(rawHeaders)) {
        headers[key.toLowerCase()] = value;
      }
    }
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    fetchCalls.push({ url, method: init?.method, headers, body });
    const response = handler(headers["ffi-symbol"] || "", body);
    return Promise.resolve(
      new Response(JSON.stringify(response.json), {
        status: response.status ?? 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
  }) as typeof fetch;
};

const resetFetch = () => {
  globalThis.fetch = originalFetch;
  fetchCalls.length = 0;
};

interface ChatCall {
  symbol: string;
  body: unknown;
  timeoutMs: number;
}

const chatCalls: ChatCall[] = [];

const installChatMock = (
  data: Record<string, unknown>,
  options: { code?: number; msg?: string; ok?: boolean } = {},
) => {
  chatCalls.length = 0;
  setChatCallForTest((symbol, body, timeoutMs) => {
    chatCalls.push({ symbol, body, timeoutMs });
    return Promise.resolve({
      ok: options.ok ?? true,
      code: 0,
      result: {
        code: options.code ?? 200,
        data: data[symbol] ?? {},
        msg: options.msg ?? "success",
      },
    });
  });
};

const resetChat = () => {
  setChatCallForTest(null);
  chatCalls.length = 0;
};

Deno.test("listDevices 请求 device_list 并过滤空字段、clamp page_size", async () => {
  installFetchMock(() => ({
    json: {
      code: 200,
      data: {
        list: [{ id: 1, uuid: "dev-1", name: "前台打印机", device_type: "printer" }],
        page: 2,
        page_size: 200,
        total: 1,
      },
      msg: "success",
    },
  }));
  try {
    const result = await listDevices({
      page: 2,
      page_size: 999,
      keyword: " 打印机 ",
      device_type: "printer",
      brand: "",
      model: undefined,
      status: 1,
    });
    assertEquals(fetchCalls.length, 1);
    assertEquals(fetchCalls[0].url, "/device_lib");
    assertEquals(fetchCalls[0].method, "POST");
    assertEquals(fetchCalls[0].headers["content-type"], "application/libary");
    assertEquals(fetchCalls[0].headers["ffi-symbol"], "device_list");
    assertEquals(fetchCalls[0].body, {
      page: 2,
      page_size: 200,
      keyword: "打印机",
      device_type: "printer",
      status: 1,
    });
    assertEquals(result, {
      list: [{ id: 1, uuid: "dev-1", name: "前台打印机", device_type: "printer" }],
      page: 2,
      page_size: 200,
      total: 1,
    });
  } finally {
    resetFetch();
  }
});

Deno.test("listDevices 默认分页参数与返回归一化", async () => {
  installFetchMock(() => ({
    json: { code: 200, data: { list: null, page: undefined }, msg: "success" },
  }));
  try {
    const result = await listDevices();
    assertEquals(fetchCalls[0].body, { page: 1, page_size: 20 });
    assertEquals(result, { list: [], page: 1, page_size: 20, total: 0 });
  } finally {
    resetFetch();
  }
});

Deno.test("createDevice 调用 device_create 并透传字段", async () => {
  installFetchMock(() => ({
    json: {
      code: 200,
      data: { id: 2, uuid: "dev-2", name: "服务器 A" },
      msg: "success",
    },
  }));
  try {
    const device = await createDevice({
      name: "服务器 A",
      device_type: "server",
      ip: "192.168.1.10",
      port: 22,
      status: 1,
    });
    assertEquals(fetchCalls[0].headers["ffi-symbol"], "device_create");
    assertEquals(fetchCalls[0].body, {
      name: "服务器 A",
      device_type: "server",
      ip: "192.168.1.10",
      port: 22,
      status: 1,
    });
    assertEquals(device.uuid, "dev-2");
  } finally {
    resetFetch();
  }
});

Deno.test("updateDevice / deleteDevice 调用对应符号", async () => {
  installFetchMock((symbol) => ({
    json: {
      code: 200,
      data: symbol === "device_update"
        ? { id: 2, uuid: "dev-2", name: "服务器 B" }
        : { id: 2, uuid: "dev-2", hard: false },
      msg: "success",
    },
  }));
  try {
    await updateDevice({ uuid: "dev-2", name: "服务器 B" });
    assertEquals(fetchCalls[0].headers["ffi-symbol"], "device_update");
    assertEquals(fetchCalls[0].body, { uuid: "dev-2", name: "服务器 B" });

    await deleteDevice({ uuid: "dev-2" });
    assertEquals(fetchCalls[1].headers["ffi-symbol"], "device_delete");
    assertEquals(fetchCalls[1].body, { uuid: "dev-2" });

    await deleteDevice({ id: 2, hard: true });
    assertEquals(fetchCalls[2].body, { id: 2, hard: true });
  } finally {
    resetFetch();
  }
});

Deno.test("getDevice 支持 reveal_password 获取明文密码", async () => {
  installFetchMock(() => ({
    json: {
      code: 200,
      data: { id: 1, uuid: "dev-1", name: "前台打印机", password: "secret" },
      msg: "success",
    },
  }));
  try {
    const revealed = await getDevice({ uuid: "dev-1", reveal_password: true });
    assertEquals(fetchCalls[0].headers["ffi-symbol"], "device_get");
    assertEquals(fetchCalls[0].body, {
      uuid: "dev-1",
      reveal_password: true,
    });
    assertEquals(revealed.password, "secret");

    // 默认不传 reveal_password，密码仍是脱敏值
    installFetchMock(() => ({
      json: {
        code: 200,
        data: { id: 1, uuid: "dev-1", name: "前台打印机", password: "****" },
        msg: "success",
      },
    }));
    const masked = await getDevice({ uuid: "dev-1" });
    assertEquals(fetchCalls[0].body, { uuid: "dev-1" });
    assertEquals(masked.password, "****");
  } finally {
    resetFetch();
  }
});

Deno.test("device_lib 返回非 200 code 时抛出 DeviceLibError", async () => {
  installFetchMock(() => ({
    json: { code: 400103, data: {}, msg: "name is required" },
  }));
  try {
    let caught: unknown = null;
    try {
      await createDevice({ name: "" });
    } catch (error) {
      caught = error;
    }
    if (!(caught instanceof DeviceLibError)) {
      throw new Error("expected DeviceLibError");
    }
    const error = caught as DeviceLibError;
    assertEquals(error.code, 400103);
    if (!/name is required/.test(error.message)) {
      throw new Error(`unexpected message: ${error.message}`);
    }
  } finally {
    resetFetch();
  }
});

Deno.test("HTTP 错误状态抛出异常", async () => {
  installFetchMock(() => ({ status: 500, json: { code: 500, msg: "boom" } }));
  try {
    let failed = false;
    try {
      await listDevices();
    } catch (error) {
      failed = /status: 500/.test((error as Error).message);
    }
    if (!failed) throw new Error("expected rejection");
  } finally {
    resetFetch();
  }
});

Deno.test("deviceTypeLabel 映射内置分类并回退原始值", () => {
  assertEquals(deviceTypeLabel("printer"), "打印机");
  assertEquals(deviceTypeLabel("network"), "网络设备");
  assertEquals(deviceTypeLabel(""), "未分类");
  assertEquals(deviceTypeLabel("custom-box"), "custom-box");
});

Deno.test("设备对话标题不超过 30 字，首条消息以标题开头", () => {
  const longName = "三楼东侧会议室超长名字的多功能打印扫描一体机设备管理";
  const device = { uuid: "abcdef12-3456-7890-abcd-ef1234567890", name: longName };
  const title = deviceChatTitle(device);
  assertEquals(title.length, 30);
  assertEquals(title.slice(0, 12), "设备 abcdef12·");
  const message = deviceChatMessage({ ...device, ip: "192.168.1.20" });
  assertEquals(message.slice(0, 30), title);
  if (!message.includes("192.168.1.20")) {
    throw new Error(`message should include ip: ${message}`);
  }
  // 新对话标题取首条消息前 30 字，必须与查找标题一致
  assertEquals(message.slice(0, 30), deviceChatTitle(device));

  const shortDevice = { uuid: "123", name: "打印机" };
  assertEquals(deviceChatTitle(shortDevice), "设备 123·打印机");
  const shortMessage = deviceChatMessage(shortDevice);
  if (!shortMessage.startsWith("设备 123·打印机：")) {
    throw new Error(`unexpected message: ${shortMessage}`);
  }
});

Deno.test("findDeviceDialogue 用 post_dialogue_list 按设备短码查找并精确匹配标题", async () => {
  const device = { uuid: "abcdef12-3456", name: "前台打印机" };
  const title = deviceChatTitle(device);
  installChatMock({
    post_dialogue_list: {
      list: [
        { id: "chat-other", title: "无关对话" },
        { id: "chat-device", title },
      ],
    },
  });
  try {
    const found = await findDeviceDialogue(device);
    assertEquals(chatCalls[0].symbol, "post_dialogue_list");
    assertEquals(chatCalls[0].body, {
      keyword: "设备 abcdef12",
      page: 1,
      page_size: 50,
    });
    assertEquals(found?.id, "chat-device");

    // 精确标题不匹配时返回 null
    installChatMock({
      post_dialogue_list: { list: [{ id: "chat-other", title: "无关对话" }] },
    });
    const missing = await findDeviceDialogue(device);
    assertEquals(missing, null);
  } finally {
    resetChat();
  }
});

Deno.test("resolveDeviceDialogueId 返回已有对话 id 或 null", async () => {
  const device = { uuid: "abcdef12-3456", name: "前台打印机" };
  installChatMock({
    post_dialogue_list: {
      list: [{ id: "chat-device", title: deviceChatTitle(device) }],
    },
  });
  try {
    assertEquals(await resolveDeviceDialogueId(device), "chat-device");

    installChatMock({ post_dialogue_list: { list: [] } });
    assertEquals(await resolveDeviceDialogueId(device), null);
  } finally {
    resetChat();
  }
});

Deno.test("chatllm 返回错误码时抛出异常", async () => {
  installChatMock({}, { code: 500, msg: "socket failed" });
  try {
    let failed = false;
    try {
      await findDeviceDialogue({ uuid: "abcdef12", name: "打印机" });
    } catch (error) {
      failed = /socket failed/.test((error as Error).message);
    }
    if (!failed) throw new Error("expected rejection");
  } finally {
    resetChat();
  }
});
