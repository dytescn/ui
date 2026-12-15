/** 优先走 SPA 路由，无法使用时退化为整页跳转。 */
export function navigate(path: string): void {
  // deno-lint-ignore no-explicit-any
  const router = (globalThis as any)["GlobalPagesRouter"];
  // 用 navigate 而不是 replace：同路由（如 /chat → /chat?uid=xxx）需要重新加载页面模块，
  // 并保留浏览器历史（返回可回到上一个对话）。
  if (router && typeof router.navigate === "function") {
    void router.navigate(path);
    return;
  }
  globalThis.location.href = path;
}
