import { Clapperboard } from "lucide-react";
import type { PublicModel } from "@/lib/api/types";
import { OptionMenu } from "@/ui/OptionMenu";

type ModelMenuProps = {
  /** The video models that take reference photos, Seedance 2.5 first. */
  models: readonly PublicModel[];
  value: string;
  onChange: (modelKey: string) => void;
};

/** The model the ad is made with. */
export function ModelMenu({ models, value, onChange }: ModelMenuProps) {
  if (models.length === 0) return null;
  return (
    <OptionMenu
      label="Model"
      icon={<Clapperboard size={15} aria-hidden="true" />}
      value={value}
      options={models.map((model) => ({ value: model.key, label: model.name }))}
      onChange={onChange}
    />
  );
}
