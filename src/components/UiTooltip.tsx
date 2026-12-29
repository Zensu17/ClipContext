import * as Tooltip from "@radix-ui/react-tooltip";
import type { ReactNode } from "react";

interface UiTooltipProps {
  label: string;
  shortcut?: string;
  children: ReactNode;
  side?: "top" | "bottom" | "left" | "right";
}

export function UiTooltip({
  label,
  shortcut,
  children,
  side = "bottom",
}: UiTooltipProps) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side={side}
          sideOffset={6}
          className="z-[100] flex items-center gap-2 rounded-[7px] border px-2.5 py-1.5 text-[11px] font-medium shadow-lg"
          style={{
            backgroundColor: "var(--bg-elevated)",
            borderColor: "var(--border-control)",
            color: "var(--text-primary)",
          }}
        >
          <span>{label}</span>
          {shortcut && (
            <kbd
              className="font-mono-readout rounded border px-1 py-0.5 text-[10px]"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-canvas)",
                color: "var(--text-secondary)",
              }}
            >
              {shortcut}
            </kbd>
          )}
          <Tooltip.Arrow style={{ fill: "var(--border-control)" }} />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export { Tooltip as RadixTooltip };
