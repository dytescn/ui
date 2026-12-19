// src/apis/sysinfo_dialog.ts
// 系统文件/目录选择：走 cyctron SSE -> libffi -> sysinfo.dll
// 复用 @funxdata/webdx/dxsse 的 SSE 封装（与 chat_ui 附件选择同一调用链路）。
import { buildSseUrl, fetchEventSource } from "@funxdata/webdx/dxsse";

const BASE_URL = globalThis.location?.origin ?? "";

interface SseCallOptions {
  timeoutMs?: number;
}

async function callSse<T>(
  query: { lib: string; symbol: string; [key: string]: unknown },
  options: SseCallOptions = {},
): Promise<T> {
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? 15000;
  const url = buildSseUrl(BASE_URL, query);

  return await new Promise<T>((resolve, reject) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      if (timer !== null) clearTimeout(timer);
      controller.abort();
      fn();
    };

    timer = setTimeout(() => {
      finish(() => reject(new Error("SSE 请求超时")));
    }, timeoutMs);

    void fetchEventSource(url, {
      method: "GET",
      signal: controller.signal,
      openWhenHidden: true,
      onmessage: (ev) => {
        if (!ev.data) return;
        try {
          const payload = JSON.parse(ev.data) as {
            code?: number;
            data?: T;
            msg?: string;
          };
          if (payload.code !== 200 && payload.code !== 0) {
            const msg = payload.msg ??
              `SSE 调用失败 (code=${payload.code})`;
            finish(() => reject(new Error(msg)));
          } else {
            finish(() => resolve((payload.data ?? null) as T));
          }
        } catch (e) {
          finish(() => reject(e instanceof Error ? e : new Error(String(e))));
        }
      },
      onerror: () => null,
    }).catch((e) => {
      finish(() => reject(e instanceof Error ? e : new Error(String(e))));
    });
  });
}

/** 弹出系统原生文件选择对话框（sysinfo post_choose_file），用户取消返回 null。 */
export async function pickSystemFile(): Promise<string | null> {
  const picked = await callSse<{ path: string | null }>(
    {
      lib: "sysinfo",
      symbol: "post_choose_file",
      once: 1,
    },
    { timeoutMs: 300000 },
  );
  return picked?.path ?? null;
}

/** 弹出系统原生目录选择对话框（sysinfo post_choose_dir），用户取消返回 null。 */
export async function pickSystemDir(): Promise<string | null> {
  const picked = await callSse<{ path: string | null }>(
    {
      lib: "sysinfo",
      symbol: "post_choose_dir",
      once: 1,
    },
    { timeoutMs: 300000 },
  );
  return picked?.path ?? null;
}
