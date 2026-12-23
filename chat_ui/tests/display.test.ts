// tests/display.test.ts
// 验证对话内容与流程展示的纯函数（不依赖页面运行时）。
import {
  displayUserContent,
  normalizeAssistantContent,
  parseDeviceExecution,
  renderFlow,
  renderMarkdown,
} from "../src/utils/display.ts";
import { buildDevicePrompt, extractBashCommands } from "../src/apis/device_chat.ts";

const assert = (condition: boolean, message: string) => {
  if (!condition) throw new Error(message);
};

Deno.test("renderMarkdown 代码块带语言头与复制按钮", () => {
  const html = renderMarkdown("说明\n\n```bash\necho <hello>\n```\n");
  assert(html.includes('class="tpl-chat-codeblock"'), "缺少代码块容器");
  assert(html.includes('data-lang="bash"'), "缺少语言标记");
  assert(html.includes('data-chat-action="copy-code"'), "缺少复制按钮");
  assert(html.includes("language-bash"), "缺少 language class");
  assert(html.includes("echo &lt;hello&gt;"), "代码未转义");
});

Deno.test("renderFlow 渲染 chatllm 的 think/plugins/reply 与插件调用", () => {
  const html = renderFlow({
    status: "ok",
    duration_ms: 12,
    stages: [
      {
        key: "think",
        status: "ok",
        duration_ms: 3,
        prompts: ["问候"],
        outputs: ["测试你好"],
      },
      {
        key: "plugins",
        status: "ok",
        duration_ms: 8,
        inputs: ["测试你好"],
        outputs: ["插件结果"],
        calls: [{
          step: 1,
          plugin: "do_test_chat",
          callbacks: ["chat"],
          status: "ok",
          duration_ms: 8,
          prompt: "问候",
          params: { prompt: "测试你好", keyword: "问候" },
          response: "插件结果",
        }],
      },
      {
        key: "reply",
        status: "skipped",
        duration_ms: 1,
        outputs: [],
      },
    ],
  });
  assert(html.includes('class="tpl-chat-reasoning tpl-chat-flow"'), "缺少流程面板");
  assert(html.includes("思考 → 插件 → 回复"), "缺少阶段摘要");
  assert(html.includes('data-stage="think"'), "缺少 think 阶段");
  assert(html.includes("do_test_chat"), "缺少插件名");
  assert(html.includes("插件结果"), "缺少插件响应");
  assert(html.includes("12 ms"), "缺少总耗时");
});

Deno.test("displayUserContent 隐藏设备上下文，只显示用户需求", () => {
  const raw = [
    "[设备管理上下文]",
    "- 设备名称：测试电脑",
    "- 地址：192.168.1.229:22",
    "",
    "[工作方式]",
    "你是设备管理助手。",
    "",
    "[用户需求]",
    "查看磁盘占用",
  ].join("\n");
  assert(displayUserContent(raw) === "查看磁盘占用", "未提取用户需求");
  assert(displayUserContent("普通问题\n第二行") === "普通问题\n第二行", "普通文本被修改");
});

Deno.test("normalizeAssistantContent 对 JSON 信封只展示 outputs 内容", () => {
  const envelope = '{"data":{"prompts":["问候"],"outputs":["测试再发送一次信息"]}}';
  assert(
    normalizeAssistantContent(envelope) === "测试再发送一次信息",
    "应只展示 outputs 内容",
  );

  const topLevel = '{"outputs":["第一行"," 第二行 ",""]}';
  assert(normalizeAssistantContent(topLevel) === "第一行\n\n第二行", "顶层 outputs 应拼接");

  assert(normalizeAssistantContent("普通回复") === "普通回复", "普通文本不应修改");
  assert(
    normalizeAssistantContent('{"name":"演示","count":2}') === '{"name":"演示","count":2}',
    "无 outputs 的 JSON 不应修改",
  );
  assert(normalizeAssistantContent("{不是JSON") === "{不是JSON", "非法 JSON 不应修改");
});

Deno.test("parseDeviceExecution 解析历史中的 device_ops 执行结果", () => {
  const raw = [
    "[device_ops ssh_exec 执行结果]",
    "命令：",
    "```bash",
    "df -h /",
    "```",
    "exit_code：0",
    "stdout：",
    "```text",
    "Filesystem Size Used",
    "```",
    "stderr：",
    "```text",
    "warn",
    "```",
    "",
    "请根据执行结果继续：如果还需要执行命令，只输出 ```bash 代码块；否则给出最终结论。",
  ].join("\n");
  const parsed = parseDeviceExecution(raw);
  assert(!!parsed, "应解析为工具卡片");
  assert(parsed!.status === "ok", "exit_code 0 应为 ok");
  assert(parsed!.command === "df -h /", "命令解析错误");
  assert(parsed!.output.includes("Filesystem Size Used"), "stdout 解析错误");
  assert(parsed!.output.includes("stderr:\nwarn"), "stderr 解析错误");
  assert(parsed!.meta === "exit_code 0", "meta 解析错误");

  const failed = parseDeviceExecution(
    "[device_ops ssh_exec 执行结果]\n命令：\n```bash\nfalse\n```\nexit_code：1\nstdout：\n```text\n```\n",
  );
  assert(failed?.status === "error", "非零退出码应为 error");
});

Deno.test("buildDevicePrompt 不产生多余空行，且支持多 shell 代码块", () => {
  const prompt = buildDevicePrompt(
    {
      uuid: "a72709ed-efec-4580-ac4e-acf19bb31703",
      name: "测试电脑",
      ip: "192.168.1.229",
      port: 22,
      account: "funx",
    },
    "查看系统",
  );
  assert(!prompt.includes("\n\n\n"), "prompt 不应出现连续空行");
  assert(prompt.includes("- 设备名称：测试电脑"), "缺少设备名称");
  assert(prompt.includes("[用户需求]\n查看系统"), "缺少用户需求");

  const commands = extractBashCommands(
    "```powershell\nGet-Date\n```\n```cmd\ndir\n```\n```text\nno\n```",
  );
  assert(JSON.stringify(commands) === JSON.stringify(["Get-Date", "dir"]), "命令提取错误");
});
