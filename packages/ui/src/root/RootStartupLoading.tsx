import type { ReactNode } from "react";
import { cn } from "@/components/lib/utils.js";
import { ZkaliCodeLogo } from "@/zkali-brand/index.js";

interface RootStartupLoadingProps {
  label: string;
  children?: ReactNode;
  busy?: boolean;
  silent?: boolean;
}

export function RootStartupLoading({
  label,
  children,
  busy = true,
  silent = true,
}: RootStartupLoadingProps) {
  return (
    <div
      className="zkali-splash"
      data-zkali-silent={silent && busy ? "" : undefined}
      role="status"
      aria-busy={busy}
      aria-label={label}
      data-testid="root-startup-loading"
    >
      <div className="zkali-launch" aria-hidden="true">
        <ZkaliCodeLogo size={80} />
      </div>
      {children}
    </div>
  );
}

/** 初始化与引导共用品牌图标，保持底色、描边、圆角和标志比例一致。 */
export function ZCodeStartupLogoBadge({
  animated = true,
  size = "default",
}: {
  animated?: boolean;
  size?: "default" | "titlebar";
}) {
  return (
    <div
      data-desktop-logo-badge={size === "titlebar" ? "true" : undefined}
      className={cn(
        "relative flex items-center justify-center overflow-hidden border border-border bg-surface text-foreground",
        size === "titlebar" ? "size-5.5 rounded-md shadow-xs" : "size-20 rounded-3xl shadow-md",
      )}
    >
      <ZkaliCodeLogo
        size={size === "titlebar" ? 14 : 44}
        className={animated && size === "default" ? "motion-safe:animate-pulse" : undefined}
      />
    </div>
  );
}
