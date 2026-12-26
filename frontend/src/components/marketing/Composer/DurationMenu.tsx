import { Clock } from "lucide-react";
import type { PublicModel } from "@/lib/api/types";
import { DurationSlider } from "@/ui/DurationSlider";
import { Flyout } from "@/ui/Flyout";

const TRIGGER =
  "inline-flex h-9 shrink-0 items-center gap-2 rounded-[10px] border border-transparent bg-overlay-hover px-3 " +
  "text-[length:var(--fs-md)] whitespace-nowrap text-foreground transition-colors " +
  "hover:border-border-strong aria-expanded:border-[color-mix(in_srgb,var(--primary)_55%,transparent)] " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50";

type DurationMenuProps = {
  model: PublicModel;
  value: string;
  onChange: (value: string) => void;
};

/** How long the ad runs: a slider, like Video Generator's, instead of a grid of every second. */
export function DurationMenu({ model, value, onChange }: DurationMenuProps) {
  const field = model.input.duration;
  const durations =
    field?.type === "string" && field.enum
      ? [...field.enum]
          .map(Number)
          .filter(Number.isFinite)
          .sort((a, b) => a - b)
      : [];
  if (durations.length === 0) return null;
  const seconds = durations.includes(Number(value)) ? Number(value) : durations[0];
  return (
    <Flyout
      label={`Duration: ${seconds}s. Change`}
      placement="below"
      width={300}
      panelLabel="Duration"
      triggerClassName={TRIGGER}
      trigger={
        <>
          <Clock size={15} aria-hidden="true" className="text-muted" />
          {seconds}s
        </>
      }
    >
      {() => <DurationSlider durations={durations} value={seconds} onChange={(next) => onChange(String(next))} />}
    </Flyout>
  );
}
