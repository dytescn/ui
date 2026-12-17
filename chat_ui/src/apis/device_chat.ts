// src/apis/device_chat.ts
// 设备管理对话辅助：设备上下文、设备 ↔ 对话绑定、manager_bashkit 命令执行。

export interface DeviceRecord {
  id?: number;
  uuid?: string;
  name?: string;
  device_type?: string;
  model?: string;
  brand?: string;
  serial_number?: string;
  ip?: string;
  port?: number;
  protocol?: string;
  account?: string;
  location?: string;
  description?: string;
  status?: number;
  remark?: string;
  [key: string]: unknown;
}

interface LibResponse {
  code: number;
  data?: unknown;
  msg?: string;
}

const DEVICE_CHAT_KEY_PREFIX = "device_chat_";

function apiUrl(path: string): string {
  const loc = globalThis.location;
  return loc ? `${loc.origin}${path}` : path;
}

/** 通过 cyctron HTTP 调用 libary（/device_lib、/bashkit、/info_lib）。 */
async function callLib<T>(
  endpoint: string,
  symbol: string,
  body: object,
): Promise<T> {
  const res = await fetch(apiUrl(endpoint), {
    method: "POST",
    headers: {
      "Content-Type": "application/libary",
      "FFI-Symbol": symbol,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${endpoint} HTTP ${res.status}`);
  const json = await res.json() as LibResponse;
  if (!json || (json.code !== 200 && json.code !== 0)) {
    throw new Error(
      `${endpoint} ${symbol} 失败 (code=${json?.code}): ${json?.msg ?? "unknown"}`,
    );
  }
  return json.data as T;
}

export async function getDeviceContext(uuid: string): Promise<DeviceRecord> {
  return await callLib<DeviceRecord>("/device_lib", "device_get", { uuid });
}

export interface BashExecResult {
  exit_code: number;
  stdout: string;
  stderr: string;
  stdout_truncated?: boolean;
  stderr_truncated?: boolean;
  host?: string;
  port?: number;
}

/** 通过 device_ops 的 ssh_exec 在真实目标设备上执行命令（凭据由插件从 device.db 读取）。 */
export async function runDeviceSsh(
  deviceUuid: string,
  commands: string,
  timeoutMs = 30000,
): Promise<BashExecResult> {
  return await callLib<BashExecResult>("/device_ops", "ssh_exec", {
    device_uuid: deviceUuid,
    commands,
    timeout_ms: timeoutMs,
  });
}

/** 高风险命令（关机 / 重启 / 删除 / 停服务等）需要执行前二次确认。 */
const DANGEROUS_PATTERNS: RegExp[] = [
  /\bshutdown\b/i,
  /\breboot\b/i,
  /\bpoweroff\b/i,
  /\bhalt\b/i,
  /\binit\s+[06]\b/i,
  /\b(restart|stop)-computer\b/i,
  /\bwmic\b.*\b(shutdown|reboot|poweroff)\b/i,
  /\brm\s+-[a-z]*[rf]/i,
  /\bmkfs\b/i,
  /\bdd\s+if=/i,
  /\bformat\s+[a-z]:/i,
  /\bdel\s+\/.*[sqf]/i,
  /\brd\s+\/s\b/i,
  /\brmdir\s+\/s\b/i,
  /\bdiskpart\b/i,
  /\breg\s+delete\b/i,
  /\bbcdedit\b/i,
  /\buserdel\b/i,
  /\bpasswd\b/i,
  /\bkillall\b/i,
  /\bpkill\b/i,
  /\bkill\s+-9\b/i,
  /\bsystemctl\s+(stop|restart|disable|poweroff|reboot)\b/i,
  /\bservice\s+\S+\s+(stop|restart)\b/i,
  /\b(stop|restart)-service\b/i,
  /\btaskkill\b/i,
  /\bsc\s+stop\b/i,
  /\bnet\s+stop\b/i,
  /\bsudo\s+(rm|shutdown|reboot|halt|poweroff)\b/i,
];

/** 判断命令是否属于高风险操作。 */
export function isDangerousCommand(command: string): boolean {
  return DANGEROUS_PATTERNS.some((pattern) => pattern.test(command));
}

export function deviceDialogueKey(uuid: string): string {
  return `${DEVICE_CHAT_KEY_PREFIX}${String(uuid).trim().replace(/-/g, "_")}`;
}

/** 保存设备 → 对话绑定到 info_lib setting。 */
export async function saveDeviceDialogue(
  deviceUuid: string,
  dialogueId: string,
): Promise<void> {
  const uuid = String(deviceUuid || "").trim();
  if (!uuid || !dialogueId) return;
  const key = deviceDialogueKey(uuid);
  try {
    const res = await fetch(apiUrl("/info_lib"), {
      method: "POST",
      headers: {
        "Content-Type": "application/libary",
        "FFI-Symbol": "info_post",
      },
      body: JSON.stringify({
        key,
        title: `设备对话 ${uuid.slice(0, 8)}`,
        value: dialogueId,
        value_type: "string",
        description: "设备管理对话绑定（chat_ui 自动维护）",
      }),
    });
    const json = await res.json() as LibResponse;
    if (json?.code === 409100) {
      await callLib("/info_lib", "info_update", { key, value: dialogueId });
    }
  } catch (error) {
    console.warn("[device_chat] 保存设备对话绑定失败:", error);
  }
}

/** 从侧边栏打开设备对话（URL 无 device 参数）时，反查该对话绑定的设备 uuid。 */
export async function resolveDeviceUuidByDialogue(
  dialogueId: string,
): Promise<string> {
  if (!dialogueId) return "";
  try {
    const data = await callLib<{ list?: Array<{ key?: string; value?: string }> }>(
      "/info_lib",
      "info_list",
      { keyword: DEVICE_CHAT_KEY_PREFIX, page: 1, page_size: 200 },
    );
    const list = Array.isArray(data?.list) ? data.list : [];
    const hit = list.find((item) => String(item?.value ?? "") === dialogueId);
    if (hit?.key) return hit.key.slice(DEVICE_CHAT_KEY_PREFIX.length).replace(/_/g, "-");
  } catch (error) {
    console.warn("[device_chat] 反查设备对话绑定失败:", error);
  }
  return "";
}

function deviceTypeLabel(value?: string): string {
  const key = String(value ?? "").trim();
  if (!key) return "未分类";
  const map: Record<string, string> = {
    printer: "打印机",
    computer: "电脑",
    server: "服务器",
    network: "网络设备",
    other: "其他",
  };
  return map[key] ?? key;
}

function fieldLine(label: string, value: unknown): string {
  const text = String(value ?? "").trim();
  return text ? `- ${label}：${text}` : "";
}

/** 构建设备管理上下文 + manager_bashkit 使用规则 + 用户需求。 */
export function buildDevicePrompt(
  device: DeviceRecord,
  userText: string,
): string {
  const ip = String(device.ip ?? "").trim();
  const port = Number(device.port ?? 0);
  const address = ip ? (port > 0 ? `${ip}:${port}` : ip) : "未填写";
  const lines = [
    `[设备管理上下文]`,
    fieldLine("设备名称", device.name),
    fieldLine("设备编号", device.uuid),
    fieldLine("设备分类", deviceTypeLabel(device.device_type)),
    `- 地址：${address}`,
    fieldLine("协议", device.protocol),
    fieldLine("品牌", device.brand),
    fieldLine("型号", device.model),
    fieldLine("序列号", device.serial_number),
    fieldLine("登录账号", device.account),
    fieldLine("位置", device.location),
    fieldLine("描述", device.description),
    fieldLine("备注", device.remark),
    ``,
    `[工作方式]`,
    `你是设备管理助手。请根据以上设备信息和用户需求，把需要执行的操作转换为命令，并在真实目标设备上执行。`,
    `需要执行命令时，只把命令放在一个 \`\`\`bash 代码块中（命令内容按目标设备的 shell 语法书写：Windows 用 cmd/PowerShell 语法，Linux/Unix 用 sh 语法）；系统会通过 device_ops 的 ssh_exec 使用设备库中保存的账号/密码 SSH 登录该设备执行，并把执行结果发回给你。`,
    `关机、重启、删除文件、停止服务等破坏性操作会先由用户确认；无法通过 SSH 完成的需求请明确说明。`,
    `仅供真实环境参考但不需要执行的命令请用普通文本或 \`\`\`text 代码块，避免被当作可执行命令。`,
    ``,
    `[用户需求]`,
    userText.trim(),
  ];
  return lines.filter((line, index, arr) => {
    // 保留空行分隔（连续空行合并）。
    if (line !== "") return true;
    return index === 0 || arr[index - 1] !== "";
  }).join("\n");
}

/** 提取回复中的 ```bash / ```sh 代码块。 */
export function extractBashCommands(text: string): string[] {
  const commands: string[] = [];
  const re = /```(?:bash|sh|shell)\s*\n([\s\S]*?)```/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    const command = (match[1] ?? "").trim();
    if (command) commands.push(command);
  }
  return commands;
}

/** 把 bash_exec 结果整理成给模型/用户看的文本。 */
export function formatBashResult(
  command: string,
  result: BashExecResult,
): string {
  const parts = [
    `命令：`,
    "```bash",
    command,
    "```",
    `exit_code：${result.exit_code}`,
  ];
  if (result.stdout) {
    parts.push("stdout：", "```text", result.stdout.replace(/\s+$/, ""), "```");
  } else {
    parts.push("stdout：（空）");
  }
  if (result.stderr) {
    parts.push("stderr：", "```text", result.stderr.replace(/\s+$/, ""), "```");
  }
  if (result.stdout_truncated || result.stderr_truncated) {
    parts.push(
      `（输出被截断：stdout_truncated=${Boolean(result.stdout_truncated)}，stderr_truncated=${
        Boolean(result.stderr_truncated)
      }）`,
    );
  }
  return parts.join("\n");
}
