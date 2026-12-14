# ZkaliCode CLI 用户数据隔离

CLI 在用户家目录下使用独立的 `~/.zkalicode`。新目录缺失即新建空环境，不能从原版 `~/.zcode` 读取、回退、迁移或写入数据。仓库内原有 `<workspace>/.zcode` 配置、工作流与 `.zcode-plugin` 插件清单仍沿用已有协议。

```text
显式路径参数 → 现有配置层优先级 → 仅未设置的默认路径
  默认用户根 = ZCODE_HOME → ZCODE_DATA_BASE_DIR/.zkalicode → 用户家目录/.zkalicode
  用户根 → cli/config.json、cli/db/db.sqlite、日志、工作流、用户指令与插件缓存
  用户根 → v2/provider_config.json、凭据与遥测状态
  用户根 → 本地聚合网关配置和运行状态
```

- 路径常量和用户根的纯解析由 `@zcode/shared/runtime-env` 提供。调用方负责提供平台 home 与 join，独立分发的脚本按同样顺序解析。
- 显式的文件路径、调用方明确传入的 baseDir、ZCODE_STORAGE_DIR、ZCODE_SESSION_DB_PATH 和各专用文件覆盖规则不变。空白环境变量不改变默认根。beta 发行默认数据目录与原版 beta 隔离。
- 目录解析不引入同步状态、背景任务或首次迁移。桌面启动、本地 CLI 和远程 CLI 在各自机器上独立解析。
- 验收使用隔离临时目录，在旧目录放置标记文件，验证未读取、未修改该文件。验证新根的配置和会话默认值，含空格或非 ASCII 字符的路径，显式配置优先，以及用户技能与项目技能作用域分离。
