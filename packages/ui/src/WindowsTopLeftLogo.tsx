import { cn } from "@/components/lib/utils.js";
import { ZkaliCodeLogo } from "@/zkali-brand/index.js";

export function WindowsTopLeftLogo({
  className,
  imageClassName,
}: {
  className?: string;
  imageClassName?: string;
}) {
  return (
    <div
      className={cn(
        "absolute left-1 top-1 mt-px ml-px z-20 flex h-12 items-center gap-2 px-3 [app-region:drag]",
        className,
      )}
    >
      <span
        role="img"
        aria-label="ZkaliCode"
        data-testid="settings-logo"
        className={cn(
          "pointer-events-none flex size-5.5 items-center justify-center rounded-md border border-border/80 bg-surface text-foreground select-none",
          imageClassName,
        )}
      >
        <ZkaliCodeLogo size={14} />
      </span>
      <span className="pointer-events-none text-ui-base font-semibold tracking-tight text-foreground select-none">
        ZkaliCode
      </span>
    </div>
  );
}
