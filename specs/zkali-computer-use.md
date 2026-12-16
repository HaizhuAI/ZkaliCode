# ZkaliCode 本机窗口控制

## 方案对照

- [OpenAI Computer Use](https://developers.openai.com/api/docs/guides/tools-computer-use) 由宿主执行、回传截图和检查结果。ZkaliCode 需要让 Agent 在每次动作后重新观察，不把界面文字当作可信指令。
- [Anthropic Computer Use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool) 强调执行环境隔离和人类确认。本机桌面没有虚拟机隔离，只适合非敏感任务。授权由用户在本地窗口选择，默认不共享图像。
- [Microsoft UFO](https://github.com/microsoft/UFO) 结合控件树和视觉。Windows 版优先使用 [UI Automation 控件模式](https://learn.microsoft.com/en-us/windows/win32/winauto/uiauto-controlpatternsoverview)，像素只用于定位已观察的控件。[PrintWindow 可能阻塞](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-printwindow)，由可结束的子进程执行。

## 归属与生命周期

本机桌面服务 → 已启用的 Computer Use 插件 → node_repl 调用账本与一次性令牌 → zcode-cua 会话 → 系统 Windows PowerShell STA 子进程 → 选定窗口。沿用现有插件开关、SDK、MCP 返回结构，不另开监听端口。私有 Helper 打包标志与本机实现分开。无本机标记、子代理、远程会话、其他平台均拒绝。

用户从可见窗口列表选择一个目标，只授权当前主会话与工作区。授权前不向模型返回窗口列表。授权面板提供单独的截图选项和停止按钮。操作需保持窗口、进程和控件身份一致。超时、停止、取消、会话回收和目标失效结束授权。不得使用全局按键、剪贴板或桌面截图降级。不能确定是否已经执行的动作禁止自动重发。用户负责避免含敏感资料的窗口，UIA 密码标记不能覆盖所有自绘内容。

## 接口与验收

- request_access、list_apps、list_windows 只返回所选应用。get_app_state 输出应用、窗口、状态 ID、有上限的控件树和可选 PNG。截图必须与目标绑定。
- left_click、set_value、perform_action、scroll 通过可用的 UIA 模式执行。权限不足、索引失效、控件不可操作、未知动作必须给出可辨识的错误。stop_computer_control 幂等。
- 用真实 WinForms 窗口通过官方客户端验证中文写入、读取、截图、坐标或索引点击、结果回读、拒绝、停止和取消。自动化覆盖跨会话、远端拒绝、超时和清理。发布前检查桌面打包中的实际宿主。
