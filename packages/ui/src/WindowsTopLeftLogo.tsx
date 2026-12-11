import { cn } from "@/components/lib/utils.js";
import zkalicodeEmblemUrl from "@/assets/zkalicode/emblem.jpg?url";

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
          "pointer-events-none flex size-5 items-center justify-center overflow-hidden rounded-md border border-border/60 bg-[#141518] select-none",
          imageClassName,
        )}
      >
        <img
          src={zkalicodeEmblemUrl}
          alt="ZkaliCode"
          draggable={false}
          className="size-full scale-110 object-cover"
        />
      </span>
      <span className="pointer-events-none text-ui-base font-semibold tracking-tight text-foreground select-none">
        ZkaliCode
      </span>
    </div>
  );
}
