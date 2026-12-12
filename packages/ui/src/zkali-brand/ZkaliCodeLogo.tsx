import { memo } from "react";
import { cn } from "@/components/lib/utils.js";

/**
 * ZkaliCode 极简一笔画几何六边 < Z > 标志（经 NanoBanana 3 三轮迭代定稿的矢量孪生）：
 * - 180° 严格旋转对称，同时承载「Z」、代码尖括号「< / >」与开放安全护盾意象
 * - 使用 `currentColor` 实时自适应浅色 / 深色 / 跟随系统主题，在 16px–512px 全尺寸清晰锐利
 */
export const ZkaliCodeLogo = memo(function ZkaliCodeLogo({
  size = 20,
  framed = false,
  className,
  iconClassName,
  ariaLabel = "ZkaliCode",
}: {
  size?: number;
  framed?: boolean;
  className?: string;
  iconClassName?: string;
  ariaLabel?: string;
}) {
  const svg = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label={ariaLabel}
      className={cn("shrink-0 text-foreground", iconClassName)}
    >
      <path
        d="M16.75 48.89 L7 32 L19.5 10.35 L44.5 10.35 L19.5 53.65 L44.5 53.65 L57 32 L47.25 15.11"
        stroke="currentColor"
        strokeWidth="4.6"
        strokeLinecap="butt"
        strokeLinejoin="miter"
        strokeMiterlimit="3"
      />
    </svg>
  );

  if (!framed) {
    return <span className={cn("inline-flex shrink-0 items-center justify-center", className)}>{svg}</span>;
  }

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-foreground",
        className,
      )}
    >
      {svg}
    </span>
  );
});
