import type { useServices } from "@/hooks/useServices.js";

type Port = NonNullable<ReturnType<typeof useServices>["cuaPermissionService"]>;

export interface FreefallConsoleContract {
  /** 工作区电脑控制插件状态，控制台保持可读。 */
  enabled: boolean;
}
export type Snapshot = Awaited<ReturnType<Port["getFreefall"]>>;
export type Policy = Snapshot["policy"];
export type Activity = Snapshot["events"][number];
