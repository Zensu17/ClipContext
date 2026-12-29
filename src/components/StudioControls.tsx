import * as SliderPrimitive from "@radix-ui/react-slider";
import * as SwitchPrimitive from "@radix-ui/react-switch";

interface StudioSwitchProps {
  id?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  ariaLabel?: string;
}

export function StudioSwitch({
  id,
  checked,
  onCheckedChange,
  disabled = false,
  ariaLabel,
}: StudioSwitchProps) {
  return (
    <SwitchPrimitive.Root
      id={id}
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      aria-label={ariaLabel}
      className="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"
      style={{
        backgroundColor: checked ? "var(--accent-btn-bg)" : "var(--bg-elevated)",
        borderColor: checked ? "var(--accent)" : "var(--border-control)",
        outlineColor: "var(--focus-ring)",
      }}
    >
      <SwitchPrimitive.Thumb
        className="pointer-events-none block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform duration-150"
        style={{
          transform: checked ? "translateX(17px)" : "translateX(2px)",
        }}
      />
    </SwitchPrimitive.Root>
  );
}

interface StudioSliderProps {
  id?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onValueChange: (val: number) => void;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}

export function StudioSlider({
  id,
  value,
  min,
  max,
  step = 1,
  onValueChange,
  disabled = false,
  ariaLabel,
  className = "w-full",
}: StudioSliderProps) {
  const safeVal = Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
  return (
    <SliderPrimitive.Root
      id={id}
      value={[safeVal]}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      aria-label={ariaLabel}
      onValueChange={(vals) => {
        if (vals.length > 0) onValueChange(vals[0]);
      }}
      className={`relative flex h-5 touch-none select-none items-center ${className}`}
    >
      <SliderPrimitive.Track
        className="relative h-1.5 w-full min-w-[48px] grow overflow-hidden rounded-full"
        style={{ backgroundColor: "var(--bg-elevated)" }}
      >
        <SliderPrimitive.Range
          className="absolute h-full rounded-full"
          style={{ backgroundColor: "var(--accent)" }}
        />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb
        className="block h-3.5 w-3.5 shrink-0 rounded-full border-2 bg-white shadow transition-transform duration-100 hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{
          borderColor: "var(--accent)",
          outlineColor: "var(--focus-ring)",
        }}
      />
    </SliderPrimitive.Root>
  );
}
