// src/app.ts
import { app_init } from "./route/app.ts";
import { device_list } from "./route/list.ts";

app_init();

try {
  await device_list();
} catch (error) {
  console.error("设备页面初始化失败:", error);
}
