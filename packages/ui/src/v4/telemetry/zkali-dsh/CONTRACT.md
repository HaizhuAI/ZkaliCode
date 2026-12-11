# zkali-dsh-telemetry

面向 ZkaliCode 对话主界面的 DSH 风格遥测 UI 模块，提供每轮回复下方的解码速率 (`tok/s`)、首字延迟 (`TTFT`)、诚实 Prompt 缓存命中率、输入框底部常驻停靠条与流体上下文玻璃瓶，以及逐轮统计弹窗。

不变量：

- 诚实缓存命中率：当存在任意未命中输入 Token (`cacheRead < promptTotal`) 时，绝不向上舍入显示 `100%`，也不将非零命中舍入为 `0%`。
- 纯只读派生：所有指标均从协议行 `TurnHeaderRow.turnMetrics` 与 `ConversationSnapshot` 纯函数派生，不额外触发远端或数据库请求。
- Hook 接点：单轮遥测挂接在 `ConversationRowView` 的 `ConversationAssistantTextActions`，输入框底部停靠条挂接在 `SessionPane` 的 `composerNode` 下方。
