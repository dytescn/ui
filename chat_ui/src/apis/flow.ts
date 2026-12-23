// src/apis/flow.ts
// chatllm 轮次流程摘要（chat_detail 附加在 assistant 消息上的 flow 字段）。

export interface ChatFlowCall {
  step?: number;
  plugin?: string;
  plugin_uuid?: string;
  plugins_type?: string;
  taskflow?: unknown;
  callback?: string;
  callbacks?: string[];
  prompt?: string;
  params?: Record<string, unknown>;
  response?: unknown;
  status?: string;
  error?: string;
  start_time?: number;
  end_time?: number;
  duration_ms?: number;
}

export interface ChatFlowStage {
  key: string;
  status?: string;
  start_time?: number;
  end_time?: number;
  duration_ms?: number;
  input?: unknown;
  prompts?: string[];
  inputs?: string[];
  outputs?: string[];
  calls?: ChatFlowCall[];
}

export interface ChatFlow {
  status?: string;
  start_time?: number;
  end_time?: number;
  duration_ms?: number;
  stages?: ChatFlowStage[];
}
