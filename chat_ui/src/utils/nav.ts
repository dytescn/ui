/** 优先走 SPA 路由，无法使用时退化为整页跳转。 */
export function navigate(path: string): void {
  // deno-lint-ignore no-explicit-any
  const router = (globalThis as any)["GlobalPagesRouter"];
  if (router && typeof router.replace === "function") {
    router.replace(path);
    return;
  }
  globalThis.location.href = path;
}
