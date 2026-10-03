import {
  Activity,
  AlarmClock,
  ArrowUpDown,
  ArrowUpFromLine,
  Axe,
  BedDouble,
  Bike,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  Camera,
  Candy,
  CarTaxiFront,
  ChevronsUp,
  CloudFog,
  Coffee,
  Coins,
  Crown,
  Dog,
  DoorOpen,
  Dumbbell,
  Flag,
  Flame,
  FlameKindling,
  Flower2,
  Footprints,
  Ghost,
  Milestone,
  Mountain,
  MountainSnow,
  PartyPopper,
  PersonStanding,
  Play,
  Rocket,
  Shuffle,
  Snowflake,
  Sofa,
  Soup,
  Sparkles,
  Star,
  Sunrise,
  Swords,
  Target,
  TrendingUp,
  Trophy,
  Tv,
  Undo2,
  UtensilsCrossed,
  Volleyball,
  Waves,
  Wind,
  Zap,
  type LucideIcon,
} from "lucide-react";

/**
 * Icons that are chosen by data (a badge's glyph, a boss's prop, a feed event's
 * coin). For fixed UI icons, import from lucide-react directly.
 */
const ICONS: Record<string, LucideIcon> = {
  Activity, AlarmClock, ArrowUpDown, ArrowUpFromLine, Axe, BedDouble, Bike, CalendarCheck, CalendarClock, CalendarDays,
  Camera, Candy, CarTaxiFront, ChevronsUp, CloudFog, Coffee, Coins, Crown, Dog, DoorOpen, Dumbbell, Flag, Flame,
  FlameKindling, Flower2, Footprints, Ghost, Milestone, Mountain, MountainSnow, PartyPopper, PersonStanding, Play,
  Rocket, Shuffle, Snowflake, Sofa, Soup, Sparkles, Star, Sunrise, Swords, Target, TrendingUp, Trophy, Tv, Undo2,
  UtensilsCrossed, Volleyball, Waves, Wind, Zap,
};

interface IconProps {
  /** A name from lib/game.ts (badge.icon, boss.icon, event.icon, WORKOUT_ICON). */
  name: string;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

export function Icon({ name, size = 18, strokeWidth = 2.5, className }: IconProps) {
  const Glyph = ICONS[name] ?? Star;
  return <Glyph size={size} strokeWidth={strokeWidth} className={className} aria-hidden="true" />;
}
