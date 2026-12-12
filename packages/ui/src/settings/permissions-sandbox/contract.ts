import type { ZkaliSandboxSettings } from "./sandboxPolicy.js";

/**
 * permissions-sandbox 对外契约：
 * 提供 5 级执行权限与沙箱围栏元数据、本地默认预设读写与设置面板组件。
 */
export type PermissionsSandboxId = string & { readonly __brand: "PermissionsSandboxId" };

export interface PermissionsSandboxContract {
  load(): ZkaliSandboxSettings;
  save(next: ZkaliSandboxSettings): void;
}
