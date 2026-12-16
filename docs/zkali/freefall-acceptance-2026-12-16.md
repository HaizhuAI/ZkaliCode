# Freefall 电脑控制与运行数据验收

2026 年 12 月 16 日 · Windows x64 · ZkaliCode 本地预览版 4.0.9-freefall.1

## 入口与用法

在本机工作区打开设置，搜索 Freefall，或直接进入「电脑控制」。开启电脑控制和 Freefall。首次进入预演，选窗时只分享无敏感内容的窗口。切换「操作引导」后，可在聊天里要求「用 Freefall 标出所选窗口的搜索框，不输入文字」。在「窗口操作」下仍需显式授予所选窗口的操作权。策略更新会终止已有授权，暂停不会取消已完成的外部操作。

「运行数据」默认关闭记录。开启后可按最近 24 小时、7 天、30 天和批次查看请求趋势、结果分布、耗时及明细。选定批次后可导出脱敏 JSONL。导入上游日志只在界面内解析，文件上限 2 MB，最多处理 2,000 个 timing 事件。原始 Freefall 日志可能包含输入内容，请勿把原文件发给其他人。设备内统计在 .zkalicode/freefall/activity.sqlite，读写时修剪超过 30 天或 2,000 条的历史，保留策略。操作耗时包含授权等待，不能代替模型推理时间。导出将本机耗时写入 extra.host_ms，未测量的六段时钟留空。

## 结果

| 验收对象 | 实测 |
| --- | --- |
| Freefall 0.2.0 的协议与日志 | 使用上游 307266048d244255a2cdff363296aaa06a07025c 的 JSON Schema、命令解析、Telemetry、ActionTiming 和 replay。5 种控件指令、3 类数据结构与日志双向读写通过，六段样本计时一致 |
| 原生窗口 | 预演与引导不修改输入框，窗口操作可写入中文。提交类按钮被拦截。密码框、截图禁用、暂停、拒绝、取消、新旧控件表及手动停止通过 |
| 电脑控制与数据用例 | 13 项通过。覆盖远端拒绝、工作区隔离、策略版本冲突、日志上限、脱敏、时间分组和异常输入 |
| CLI 动态配置及插件 | 13 项通过。修复浏览器宿主先启动时保留旧的电脑控制目录和启用状态。开关更新后复核官方插件目录 |
| node_repl | 10 个测试文件共 80 项通过 |
| Electron 端到端 | 预先开启及启动后再开启均通过。使用隔离配置、本机模拟 OpenAI 兼容服务和真实 All In 网关，经过聊天输入框、Agent、官方 MCP 宿主、临时 WinForms 选窗与操作引导，再从设置页回读。最终记录共 3 条，观察 15,645 毫秒含选窗，引导 29 毫秒，停止 0 毫秒。已执行为 0，未向窗口发送输入 |
| 界面 | Electron 设置搜索定位、切换模式、暂停与恢复、趋势图通过。组件在中英文、深浅两种主题、358 至 860 像素宽度用浏览器验证。测试了空态、过滤、导入、导出、清除 |
| 工程检查 | 根项目类型检查与 CLI 的 34 个任务通过。架构检查零违规。根项目和 CLI 静态检查均为零错误，分别保留 546 与 87 个警告 |
| 构建 | 重建 Electron 主进程、Host、预加载、渲染端、CLI 和 MCP 宿主。预览包复用 4.0.8 的 Windows Electron 外壳、原生依赖及未变更资源，已在隔离数据目录启动验证。未执行安装升级或发布 |

## 复测命令

在已安装项目依赖的仓库根目录运行。上游对照需要受信的 Freefall 检出目录、Python 及其依赖。窗口用例需要交互式 Windows 桌面，测试器只选择本次创建的随机标题测试窗口。

~~~powershell
node --import tsx --test scripts/test/freefall.test.mjs scripts/test/zkali-computer-use.test.mjs
node --import tsx scripts/check-freefall-contract.mjs --source <Freefall源目录>
pnpm --dir apps/zcode-cli/packages/bootstrap exec vitest run tests/dynamic-mcp-config.test.ts tests/plugin-runtime-features.test.ts --testTimeout=60000
pnpm --dir apps/zcode-cli/packages/node-repl-host test
node apps/zcode-cli/packages/node-repl-host/scripts/build.mjs
node scripts/check-computer-use-windows.mjs --live --freefall
~~~

## 边界

实现 [Freefall 协议与命令子集](../../specs/zkali-freefall.md)，保留 [MIT 许可](freefall-license.txt)。没有运行上游常驻服务、全桌面接管、语音输入或多平台原生执行器。引导仅支持有 UIA 控件的窗口。高风险词匹配不能保证识别所有提交操作。默认拒绝远端管理。测试中的模型返回由固定脚本控制，未验证所有真实模型自主生成指令的质量。本次没有修改用户已安装程序、现有插件开关或历史数据。
