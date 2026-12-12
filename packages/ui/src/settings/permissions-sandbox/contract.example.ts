import type { PermissionsSandboxContract } from "./contract.js";

export function examplePermissionsSandbox(contract: PermissionsSandboxContract): string {
  return contract.load().defaultMode;
}
