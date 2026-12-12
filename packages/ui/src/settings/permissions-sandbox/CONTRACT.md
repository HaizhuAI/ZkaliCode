# permissions-sandbox

ZkaliCode 沙箱与执行权限设置模块，对外统一暴露 5 级权限预设（`Plan` / `Safe(build)` / `Auto(edit)` / `Turbo(guarded)` / `Full Access(yolo)`）与三层沙箱边界元数据及设置面板。

不变量：

- 权限等级 1:1 映射 ZCode v4 `PermissionService` 真实执行模式，不引入虚假伪模式。
- 仅通过公开入口 `index.ts` 与 `contract.ts` 对外暴露。
