# ZkaliCode 独立数据根

桌面、Web 后端与命令行使用 ZkaliCode 专用用户目录 `~/.zkalicode`。首次启动、重开、清空、导出、扫描与路径切换均不读取、复制或删除 ZCode 的用户目录 `~/.zcode`。两个应用可以同时安装。旧数据继续留在原处，需要在本产品内重新配置账号和偏好。

## 目录归属

```text
HOME / USERPROFILE → .zkalicode/v2/setting.json → 应用设置的 dataBaseDir
配置的 dataBaseDir > ZCODE_DATA_BASE_DIR > 主目录 → .zkalicode → v2、workspace、worktrees
用户主目录 → .zkalicode → CLI 配置、AGENTS.md、全局命令和技能
远端主目录 → .zkalicode/server → 服务、版本、运行记录
```

- `@zcode/shared/runtime-env` 的 `ZCODE_DATA_DIR_NAME` 统一定义产品目录名，应用数据路径继续由 services 的 `getZCodeDataRootDir` 解析。更改存储位置时仅复制本产品的 v2 数据，不复制引导设置。用户显式指定的根目录、单文件与测试隔离配置沿用各自的优先级。
- 系统凭据库使用独立服务名称并按文件路径区分条目。旧产品的凭据库、登录态和设置不作为缺省值。分支会话的业务及传输协议不变。
- 项目内 `.zcode/config.json`、`.zcode/skills`、`.zcode/workflows` 等约定仍属于仓库。插件清单 `.zcode-plugin` 与公开 API 名称保持兼容。
- 安装器遇到产品数据目录仍需阻止覆盖，兼顾已有 ZCode 文件。测试通过临时目录构造旧目录标记与新目录，验证首次读取、切换自定义目录、CLI 配置、用户与项目路径、Server 路径推断及存储扫描。核对旧标记原样保留，且不会出现在新目录中。

## 回归检查

运行 `node --import tsx --test scripts/test/independent-data-root.test.mjs`。测试只接触临时夹具，不调用系统凭据库。Desktop E2E 继续使用 runner 隔离 HOME，在其内查找本产品的用户路径。
