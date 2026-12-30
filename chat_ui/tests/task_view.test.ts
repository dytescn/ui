// tests/task_view.test.ts
// 验证任务步骤 → ChatFlow 转换与「处理过程」卡片结构（与最终助手消息的 flow 渲染一致）。
import { renderTaskCardHtml, taskStepsToFlow } from "../src/rout/task_view.ts";
import { renderFlow } from "../src/utils/display.ts";
import type { ChatTask } from "../src/apis/tasks.ts";

const assertEquals = (actual: unknown, expected: unknown, message?: string) => {
  const left = JSON.stringify(actual);
  const right = JSON.stringify(expected);
  if (left !== right) {
    throw new Error(`${message ?? "assertEquals"}: ${left} !== ${right}`);
  }
};

const assertIncludes = (text: string, needle: string, message?: string) => {
  if (!text.includes(needle)) {
    throw new Error(`${message ?? "assertIncludes"}: 缺少 ${needle}`);
  }
};

const runningTask = (): ChatTask => ({
  task_id: "task-1",
  dialogue_id: "11111111-1111-4111-8111-111111111111",
  status: "running",
  stage: "plugins",
  created_at: 1000,
  updated_at: 2000,
  steps: [
    {
      seq: 1,
      stage: "think",
      status: "running",
      title: "理解需求",
      time: 1000,
    },
    {
      seq: 2,
      stage: "think",
      status: "done",
      title: "理解需求完成",
      detail: { prompts: ["插件结果|执行结果"], outputs: ["插件结果|执行结果"] },
      time: 1200,
    },
    {
      seq: 3,
      stage: "plugins",
      status: "running",
      title: "检索并调用插件",
      detail: { prompts: ["插件结果|执行结果"] },
      time: 1300,
    },
    {
      seq: 4,
      stage: "plugins",
      status: "running",
      title: "调用插件：chat_plugins_base",
      detail: {
        plugin: "chat_plugins_base",
        plugin_uuid: "uuid-1",
        keyword: "插件结果|执行结果",
        step: 1,
      },
      time: 1400,
    },
  ],
});

Deno.test("taskStepsToFlow 生成与最终 flow 相同结构的 stages", () => {
  const flow = taskStepsToFlow(runningTask());
  assertEquals(flow.status, "running");
  const keys = (flow.stages ?? []).map((stage) => stage.key);
  assertEquals(keys, ["think", "plugins"]);
  const think = flow.stages![0];
  assertEquals(think.status, "ok");
  assertEquals(think.prompts, ["插件结果|执行结果"]);
  const plugins = flow.stages![1];
  assertEquals(plugins.status, "running");
  assertEquals(plugins.calls?.length, 1);
  assertEquals(plugins.calls![0].plugin, "chat_plugins_base");
  assertEquals(plugins.calls![0].status, "running");
  assertEquals(plugins.calls![0].prompt, "插件结果|执行结果");
});

Deno.test("renderTaskCardHtml 与最终助手消息使用同一 renderFlow 结构与展开态", () => {
  const task = runningTask();
  const html = renderTaskCardHtml(task);
  // 同一模板外壳与流程组件
  assertIncludes(html, 'class="flex justify-start"');
  assertIncludes(html, 'class="tpl-chat-message flex flex-col gap-2"');
  assertIncludes(html, "处理流程");
  assertIncludes(html, "tpl-chat-flow-stages");
  assertIncludes(html, 'data-stage="think"');
  assertIncludes(html, 'data-stage="plugins"');
  assertIncludes(html, "tpl-chat-flow-call");
  assertIncludes(html, "chat_plugins_base");
  // 运行中默认展开
  assertIncludes(html, "tpl-chat-flow\" data-flow-status=\"running\" open");
  // 任务标记
  assertIncludes(html, "data-chat-task");
  assertIncludes(html, 'data-task-id="task-1"');

  // 与最终 flow 渲染（同任务完成后的 stages）结构一致
  const finalFlow = taskStepsToFlow({ ...task, status: "done", stage: "done" });
  const finalHtml = renderFlow(finalFlow);
  assertIncludes(finalHtml, "tpl-chat-flow-stages");
  assertIncludes(finalHtml, 'data-stage="think"');
  assertIncludes(finalHtml, 'data-stage="plugins"');
  assertIncludes(finalHtml, "tpl-chat-flow-call");
});

Deno.test("taskStepsToFlow 完成态状态映射为 ok/error", () => {
  const done = taskStepsToFlow({
    ...runningTask(),
    status: "done",
    stage: "done",
    created_at: 1000,
    updated_at: 1500,
    steps: [
      { seq: 1, stage: "think", status: "done", title: "理解需求完成", time: 1000 },
      { seq: 2, stage: "reply", status: "done", title: "回复生成完成", time: 1500 },
    ],
  });
  assertEquals(done.status, "ok");
  assertEquals(done.duration_ms, 500);
  assertEquals((done.stages ?? []).map((s) => s.key), ["think", "reply"]);
  assertEquals((done.stages ?? []).map((s) => s.status), ["ok", "ok"]);

  const failed = taskStepsToFlow({
    ...runningTask(),
    status: "error",
    stage: "error",
    steps: [{ seq: 1, stage: "reply", status: "error", title: "云端回复失败", time: 1000 }],
  });
  assertEquals(failed.status, "error");
  assertEquals(failed.stages![0].status, "error");
});
