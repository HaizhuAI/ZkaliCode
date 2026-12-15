# WorkBuddy 接入 All In

ZkaliCode 在 All In 中使用腾讯官方 CodeBuddy Agent SDK。国际版和国内版分别使用各自的账号环境。网页已登录的状态与 SDK 的模型访问权限可能不同。请使用 [腾讯官方授权说明](https://www.workbuddy.ai/docs/cli/iam) 中对应地区的账号或 API Key。模型列表取自 SDK，实际权限和额度由服务端决定。

## 安装可选的 SDK

已完成安装的电脑可以跳过这一步。其他电脑请先安装 Node.js 24 和 npm。以下命令将固定版本安装到 ZkaliCode 用户目录，适用于默认数据根。使用自定义数据目录时，把根路径换成该目录中的 .zkalicode。

Windows PowerShell

```powershell
npm install --prefix "$env:USERPROFILE\.zkalicode\integrations\workbuddy" --ignore-scripts --save-exact @tencent-ai/agent-sdk@0.3.313
```

macOS 和 Linux

```sh
npm install --prefix "$HOME/.zkalicode/integrations/workbuddy" --ignore-scripts --save-exact @tencent-ai/agent-sdk@0.3.313
```

## 使用

1. 打开「设置 → Allin 聚合网关」，展开对应地区的 WorkBuddy，点击「登录授权」。国际版使用腾讯的 codebuddy.ai 授权页，登录完成后自动同步。如果 SDK 已经登录，可能无需再打开网页。
2. 每个地区只绑定一个当前 SDK 会话。要接入其他已授权的账号，可逐行导入对应地区的官方 API Key，再在各账号下点击「同步模型」。不要粘贴浏览器 Cookie。直接导入的 API Key 随本机网关配置保存，请勿分享该文件。
3. 选择一个模型并点击「测试」。测试会消耗少量额度。支持工具的 WorkBuddy 模型会进行两步验证。看到模型名称和响应时间后，在对话的供应商菜单中选择 Allin 聚合网关及相应的模型。账号权限变化后，可在此处重新测试。
4. 每次同步会读取账号返回的工具能力。仅在所选模型明确支持时，网关才提供受限工具。删除会话引用不会注销官方客户端。

## 工具调用与限制

使用 All In 1.5.0 或更高版本。在账号行选择模型并点击「测试」。对明确支持工具的 WorkBuddy 模型，网关要求它调用一个无副作用的验证函数，随后生成一次性随机码，只有模型正确返回随机码才会通过。纯文本模型仍仅测试回复。该诊断消耗少量模型额度，不能代替工作区任务验收。

Agent 每轮提供可用工具，包括 Read、Edit、Write、Bash、工具搜索和已启用的 MCP 插件。网关只返回结构化请求，读写、命令和插件均由 ZkaliCode 宿主执行。SDK 的同名原生工具保持禁用，不允许把普通文本或 DSML 当成指令。需要修改文件时请选择允许变更并要求确认的模式。审批弹窗中核对路径和命令后可只批准一次。拒绝后模型会收到宿主的结果。

排查时先检查本机端口 17332 的 /health 是否显示新版本，再同步账号目录并选择模型。旧对话可保留。若历史中已有错误的工具标记，可新建临时任务以排除旧上下文。独立输入“请查询本机系统信息”可使用只读摘要。包含读写或其他任务时按正常工具权限处理。

### 目录中的模型为什么有时无法使用

官方 SDK 的候选目录也可能列出当前账号没有权限使用的模型。网关在工具测试或实际调用中收到明确的权限拒绝或模型服务不存在时，仅将该账号下的对应模型移出可用目录。其他账号可用的同名模型继续保留。设置页仍列出候选模型，方便权限改变后重新测试。复测成功后恢复到模型选择器。网络故障、超时、限流不会永久移除模型。

## 开发回归

在仓库根目录运行以下命令。最后两条命令使用本机 WorkBuddy 国际版授权和合成项目，消耗账号额度。开发验收只允许临时文件和固定的本机测试命令。可以在最后一条命令末尾附加模型 ID，例如 workbuddy-ai/balanced-model。

~~~sh
node --test scripts/test/allin-catalog.test.mjs scripts/test/allin-tools.test.mjs
node scripts/check-allin-live.mjs --live
node --import tsx scripts/check-allin-development.mjs --live --diagnostics --deferred
~~~

通过以下命令逐个验证已授权目录中声明支持工具的模型。每个模型都要消耗真实额度，最多同时检查两个。可在末尾追加一个或多个以 workbuddy-ai/ 开头的模型 ID 限定范围。未返回验证代码的模型会标记为未通过。

~~~sh
node --import tsx scripts/check-allin-development.mjs --live --catalog-check
~~~

## 其他供应商

- OpenAI 兼容和 Anthropic 接口可按账号同步模型。若上游不提供目录，可在账号下手动设置模型 ID，多个 ID 用逗号分隔。
- 标为占位的服务需要先填写该服务明确提供的兼容 API 地址。支持 HTTPS 及本机回环地址。请勿输入网页聊天地址或带密钥的 URL。
- 未经实际调用的模型不保证有访问权限。授权失败时请检查地区与账号；无访问权或达到额度时请按服务方的提示处理。

## 会话缓存

为每个独立会话发送稳定且唯一的 `x-session-id`，并在下一次请求中携带完整、有序的对话历史。ZkaliCode 会自动传递会话标识。多用户网关应按用户隔离这些标识。账号、模型、工具定义或历史发生变化时将重建连接，不能依赖某次回答曾经使用的上下文。默认最多 4 个活动或闲置 SDK 实例，普通闲置保留 5 分钟，挂起的工具调用最多保留 90 秒。

上游实际返回的读取量位于 `usage.prompt_tokens_details.cached_tokens`。输入量已经包含缓存读取和写入，计算总量时不要重复相加。普通 JSON 和 SSE 均可用，SSE 的最后一条用量帧在 `[DONE]` 前。工具结果只接受匹配原请求的会话、调用 ID、参数和历史；用户取消、账号停用或会话失配时不重放答案。短输入、模型切换和服务端过期均可能不命中缓存。
