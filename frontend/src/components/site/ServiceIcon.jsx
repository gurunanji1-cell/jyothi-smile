import {
  Stethoscope, Activity, Anchor, Sparkles, Sun, Crown, Scissors, Smile, AlignCenter, Gem, Baby, HeartPulse,
} from "lucide-react";

const ICONS = {
  stethoscope: Stethoscope, activity: Activity, anchor: Anchor, sparkles: Sparkles, sun: Sun, crown: Crown,
  scissors: Scissors, smile: Smile, "align-center": AlignCenter, gem: Gem, baby: Baby, "heart-pulse": HeartPulse,
};

export const ICON_NAMES = Object.keys(ICONS);

export const ServiceIcon = ({ name, className = "h-6 w-6" }) => {
  const Icon = ICONS[name] || Sparkles;
  return <Icon className={className} strokeWidth={1.6} />;
};
