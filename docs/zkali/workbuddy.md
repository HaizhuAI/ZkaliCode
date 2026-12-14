# WorkBuddy 接入 All In

ZkaliCode 4.0.5 在 All In 中使用腾讯官方 CodeBuddy Agent SDK。国际版和国内版分别使用各自的账号环境。网页已登录的状态与 SDK 的模型访问权限可能不同。请使用 [腾讯官方授权说明](https://www.workbuddy.ai/docs/cli/iam) 中对应地区的账号或 API Key。模型列表取自 SDK，实际权限和额度由服务端决定。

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
3. 选择一个模型并点击「测试」。测试会发出一次简短请求，可能消耗额度。看到模型名称和响应时间后，在对话的供应商菜单中选择 Allin 聚合网关及相应的模型。账号权限变化后，可再次同步。
4. 这条连接仅提供文本会话，不调用 SDK 的本机工具。CLI 独立管理登录状态；在网关删除会话引用不会注销官方客户端。

## 其他供应商

- OpenAI 兼容和 Anthropic 接口可按账号同步模型。若上游不提供目录，可在账号下手动设置模型 ID，多个 ID 用逗号分隔。
- 标为占位的服务需要先填写该服务明确提供的兼容 API 地址。支持 HTTPS 及本机回环地址。请勿输入网页聊天地址或带密钥的 URL。
- 未经实际调用的模型不保证有访问权限。授权失败时请检查地区与账号；无访问权或达到额度时请按服务方的提示处理。
