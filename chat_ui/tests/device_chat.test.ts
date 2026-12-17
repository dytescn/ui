// tests/device_chat.test.ts
// 验证设备管理对话的纯函数：提示词、命令提取、危险命令判断、结果格式化。

import {
  buildDevicePrompt,
  extractBashCommands,
  formatBashResult,
  isDangerousCommand,
} from "../src/apis/device_chat.ts";

const assertEquals = (actual: unknown, expected: unknown, message?: string) => {
  const left = JSON.stringify(actual);
  const right = JSON.stringify(expected);
  if (left !== right) {
    throw new Error(`${message ?? "assertEquals"}: ${left} !== ${right}`);
  }
};

Deno.test("buildDevicePrompt 包含设备信息、SSH 规则与用户需求", () => {
  const prompt = buildDevicePrompt(
    {
      uuid: "a72709ed-efec-4580-ac4e-acf19bb31703",
      name: "测试电脑",
      device_type: "computer",
      ip: "192.168.1.229",
      port: 22,
      brand: "thinkpad",
      account: "admin",
      password: "****",
    },
    "重启这台设备",
  );
  for (const expected of [
    "[设备管理上下文]",
    "测试电脑",
    "a72709ed-efec-4580-ac4e-acf19bb31703",
    "192.168.1.229:22",
    "device_ops",
    "ssh_exec",
    "重启这台设备",
  ]) {
    if (!prompt.includes(expected)) {
      throw new Error(`prompt missing: ${expected}`);
    }
  }
  if (prompt.includes("****")) {
    throw new Error("prompt should not include masked password");
  }
});

Deno.test("extractBashCommands 只提取 bash/sh/shell 代码块", () => {
  const content = [
    "先看系统信息",
    "```bash",
    "uname -a",
    "```",
    "参考：",
    "```text",
    "not a command",
    "```",
    "```sh",
    "whoami",
    "```",
  ].join("\n");
  assertEquals(extractBashCommands(content), ["uname -a", "whoami"]);
});

Deno.test("isDangerousCommand 识别破坏性命令", () => {
  const dangerous = [
    "shutdown -h now",
    "sudo reboot",
    "poweroff",
    "rm -rf /tmp/x",
    "systemctl stop nginx",
    "shutdown /s /t 0",
    "Stop-Computer -Force",
    "taskkill /F /IM foo.exe",
  ];
  for (const command of dangerous) {
    if (!isDangerousCommand(command)) {
      throw new Error(`should be dangerous: ${command}`);
    }
  }
  const safe = [
    "uname -a",
    "df -h",
    "systemctl status nginx",
    "ls -la /var/log",
    "echo hello",
  ];
  for (const command of safe) {
    if (isDangerousCommand(command)) {
      throw new Error(`should be safe: ${command}`);
    }
  }
});

Deno.test("formatBashResult 输出命令、退出码与 stdout/stderr", () => {
  const text = formatBashResult("uname -a", {
    exit_code: 0,
    stdout: "Linux dev 6.1\n",
    stderr: "warn\n",
    stdout_truncated: false,
    stderr_truncated: false,
  });
  if (!text.includes("uname -a") || !text.includes("exit_code：0")) {
    throw new Error(`unexpected format: ${text}`);
  }
  if (!text.includes("Linux dev 6.1") || !text.includes("warn")) {
    throw new Error(`unexpected format: ${text}`);
  }
});
