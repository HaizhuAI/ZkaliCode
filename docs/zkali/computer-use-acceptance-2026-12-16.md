# ZkaliCode 4.0.8 电脑控制验收

2026 年 12 月 16 日 · Windows x64 本机 · 实现 bd777df3 · node_repl 0.7.2 · 电脑控制 0.6.7

## 如何使用

1. 在 Windows 本地工作区启用「设置 → 电脑控制」，新建主会话，先打开准备操作的普通应用。
2. 描述需要完成的目标。第一次调用时，用户在本机选择一个非敏感窗口。默认只读，操作和共享截图分别勾选。选中的内容可能发送给当前模型。
3. 顶部控制条可随时停止。更换窗口需结束本次授权，下一次重新选窗。权限最长五分钟，包含选窗时间。超时或中断后先核对应用状态，避免重复提交。

## 实测与验收标准

| 检查 | 通过标准 | 结果 |
| --- | --- | --- |
| 原生选窗 | 拒绝不返回清单，只读无法写入，未同意截图不发图 | 通过 |
| SDK 与真实控件 | 限定一个 PID，写入中文，读取 PNG，点击按钮，再读取变化后的独立标签 | 通过 |
| 操作防错 | 拒绝其他 PID、失效索引和过期帧，当前帧坐标可命中按钮 | 通过 |
| 受保护输入 | 动态显示模拟密码框，UIA 树与返回体无测试值，截图暂停 | 通过 |
| 撤销 | SDK 停止、原生停止按钮、等待时中断均阻止继续使用旧授权 | 通过 |
| 已构建的 MCP 宿主 | 通过 stdio 协议 2026-07-28 和独立 Worker 跨调用绑定同一窗口，回读中文和图像，拒绝子代理 | 通过 |
| 生命周期 | 并发、远端、缺少身份、跨工作区、超时和可能已执行动作不重放 | 5 项自动化测试通过，时间边界使用模拟时钟 |
| 兼容性 | 原有私有 broker 不可用行为保持，官方宿主版本和插件根路径校验生效 | CUA 3 项、宿主 80 项通过 |
| 静态检查 | 主项目与 CLI 类型检查、Lint 无错误 | 通过，主项目 546 条、CLI 87 条警告 |

真实窗口用例使用单独的 WinForms 临时程序。测试器只可对测试进程树中的授权框选择唯一随机标题的测试窗口。正式包不含自动确认开关。验收直接调用客户端和打包宿主，没有让每个 All In 模型分别操作桌面。此前的 [All In 开发验收](allin-development-acceptance-2026-12-16.md) 针对 4.0.7。调研依据和职责边界见 [方案规格](../../specs/zkali-computer-use.md)。

## 补充验证 · All In 模型决策

在 b5808ca6 的 Windows 工作区，另用隔离配置运行本机 All In 网关、WorkBuddy 登录会话、桌面 CLI 插件宿主和同一套 WinForms 测试窗口。每次生成新字符串。只把测试控件的名称、索引和值交给模型，未传桌面图片。每轮只允许模型从 set_value 和 left_click 中选一项，校验目标和参数后交给 MCP 执行。第二轮必须由按钮更新独立标签，第三轮模型必须从树中读回随机值。下表从首次读取控件计时，排除启动和选窗。

| 模型 | 结果 | 成功轮次耗时 |
| --- | --- | ---: |
| workbuddy-ai/deepseek-v4.1-flash | 首次通过 | 21.497 秒 |
| workbuddy-ai/glm-5.3 | 首次第一轮 HTTP 502，未执行界面动作。独立新会话复测通过 | 35.176 秒 |

该验证使用限定动作的测试适配器。常规 Agent 自主检索插件、编写完整 JS 和不同视觉模型的图像理解能力需分别验证。单次重试成功不能证明上游可用性或生产 SLA。

发布相关回归包含 47 项 Node 测试和 9 个规格中的 44 项工程测试。工程测试首次 43 项通过，剩余 1 项因 Windows 路径分隔符与断言不一致失败。仅统一该测试断言的分隔符后，44 项全部通过。本次未运行整个 182 个规格的工程测试集合。

## Windows 安装包复验

GitHub Actions [49758993316](https://github.com/HaizhuAI/ZkaliCode/actions/runs/49758993316) 构建提交 b5808ca6，后续仅更新测试与报告。Windows x64 安装包大小 206,354,671 字节，SHA-512 与 latest.yml 一致，SHA-256 为 `6c64cae711f2bf07504b6f337b1736cdda40631f38853cb0ca2082fb98b5ca05`。

- 提取安装包后，核实桌面程序版本 4.0.8.0、All In 1.5.0、MCP 宿主 UIA 模块、插件 SDK 和使用说明。用包内 CLI 的插件宿主入口加载包内 server.js，通过独立 Worker 作两轮选窗、写入、状态及图像回读。
- 使用包内网关、CLI 和插件重复上述受限动作测试，deepseek-v4.1-flash 三轮通过，20.052 秒。
- 使用隔离配置启动解包后的 Electron 桌面。51 个启动采样中未发现旧标志，1280 和 720 像素宽度下工作区均有编辑器，无横向溢出。模拟服务的模型探测和配置同步通过，旧目录的哨兵文件未变动。
- 插件 bootstrap 扩展测试首次遇到默认五秒超时、路径分隔符、Windows 工作区键与 POSIX 执行位差异，另有两处插件数仍按加入 Zkali 前的 16 项断言。复测使用现有 17 个公开插件的清单，比较真实脚本内容和源文件执行位。仅这次测试命令设置 --testTimeout=60000，未改产品超时。四个测试文件共 79 项通过。

## 复测

在已安装依赖的仓库根目录运行。真实窗口测试需要交互式 Windows 桌面、Windows PowerShell 5.1、.NET Framework 和允许编译本地静态代码的系统策略。

~~~powershell
node --test scripts/test/zkali-computer-use.test.mjs
pnpm exec vitest run --config packages/zcode-cua/vitest.config.ts
pnpm --dir apps/zcode-cli/packages/node-repl-host test
pnpm --dir apps/zcode-cli/packages/bootstrap exec vitest run tests/plugin-runtime-features.test.ts tests/official-plugin-cache-fs.test.ts tests/official-plugin-runtime.test.ts tests/plugins.test.ts --testTimeout=60000
node apps/zcode-cli/packages/node-repl-host/scripts/build.mjs
node scripts/check-computer-use-windows.mjs --live
~~~

## 边界

本次交付限本机 Windows UIA。其他平台产物不具备这条原生操作路径。浏览器仍优先使用 Browser Use。控件树限制为 220 个节点、14 层和约 4.5 秒遍历预算。缺少 UIA 支持的自绘界面、受保护表面、提权窗口和企业策略受限环境不保证可用。没有全局按键、拖拽、剪贴板、任意像素输入和自动启动应用的降级路径。截图只取目标窗口，可能受应用渲染方式影响。密码保护依赖 UIA 标记，不能保证识别所有敏感信息。已获操作授权的应用可能产生外部影响，务必避免敏感操作和不可信窗口。此验收未覆盖所有第三方应用、远程环境、长期稳定性或全模型自主规划。
