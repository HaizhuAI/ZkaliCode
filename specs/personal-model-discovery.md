# 自定义 Provider 模型探测与导入

- 设置页仅对已保存的自定义 API Provider 开放“一键探测并导入”；先提交正在编辑的连接地址、协议及密钥，再由目标 Environment 的 Provider Settings 服务读取权威配置，不在浏览器中发送跨域请求。
- OpenAI Chat Completions / Responses 使用配置 API 根路径下的 `GET /models`；Anthropic Messages 使用 `/v1/models`（配置已经以 `/v1` 结束时仅追加 `/models`）。配置如果写成完整的消息/响应路径，先剥离路径尾段。
- 只接受 HTTPS 或本机 loopback HTTP、禁止 URL 内嵌凭据、查询、片段和跨域重定向；请求有 15 秒超时和响应大小上限。使用对应 API Key，并复用目标 Environment 的 Host 网络传输（代理、No Proxy、自定义 CA）；不在错误、日志或反馈中回显密钥与上游正文。
- 目录来自 `data` 或 `models` 数组；只导入合法、非禁用、去重后的 ID，限制一次最多 200 项。空目录/网络/认证错误显示为失败，不改动模型。已有模型不覆盖；Host 在同一 Provider Settings 操作边界探测并写入模型，每次实际写入前重新校验探测时的地址、协议、密钥与启用状态；连接更改时丢弃过期结果。新模型复用现有 Personal Model 写入服务与推荐配置解析，不另持有第二份事实。
- UI 仅显示忙碌、导入数和错误，不接收模型 ID 以免在 Renderer 形成另一条写入链；Host 将已有模型与新发现模型去重。导入中途失败可重试，下一次只补缺失项。桌面和远端设置的请求必须落在当前目标 Environment，不能把远端 API 地址转发到本地。
- 验收：OpenAI/Anthropic 格式、重复/禁用 ID、空目录、HTTP 401、超时/超限/跳转、旧模型保留、重复点击、切换地址或凭据期间旧探测响应不可写入，以及经代理或自定义 CA 的目录请求。若自定义上游不提供模型目录，则保留手动添加入口。
