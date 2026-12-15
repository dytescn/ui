// src/sysinfo_init.ts
// 启动时采集系统基础信息并写入 setting.system_info（平台、语言、时区）。
// 之前 setup.json 只写入了 {"platform":"unknown","language":"unknown","timezone":"unknown"} 占位值。
import { getSystemBasicInfo } from "./apis/sysinfo.ts";
import { setSetting } from "./apis/setting.ts";

/** 把 sysinfo 返回的系统名称 / navigator 信息归一化为平台标识。 */
function detect_platform(system_name?: string | null): string {
  const text = [
    system_name ?? "",
    globalThis.navigator?.platform ?? "",
    globalThis.navigator?.userAgent ?? "",
  ]
    .join(" ")
    .toLowerCase();
  if (text.includes("windows")) return "windows";
  if (text.includes("mac") || text.includes("darwin")) return "macos";
  if (text.includes("linux")) return "linux";
  return "unknown";
}

function detect_language(): string {
  return globalThis.navigator?.language || "unknown";
}

function detect_timezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "unknown";
  } catch {
    return "unknown";
  }
}

/** 采集并写入系统基础信息；失败只记录日志，不阻塞启动。 */
export async function sync_system_info(): Promise<void> {
  try {
    // sysinfo 失败时仍使用 navigator 信息兜底。
    const basic = await getSystemBasicInfo().catch((error) => {
      console.warn("[sysinfo] 获取系统基础信息失败，使用浏览器信息兜底:", error);
      return null;
    });
    const info = {
      platform: detect_platform(basic?.name),
      language: detect_language(),
      timezone: detect_timezone(),
    };
    await setSetting("system_info", JSON.stringify(info));
    console.log("[sysinfo] 已更新系统基础信息:", info);
  } catch (error) {
    console.error("[sysinfo] 写入系统基础信息失败:", error);
  }
}
