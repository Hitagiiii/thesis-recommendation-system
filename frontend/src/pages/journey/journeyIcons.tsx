import {
  BookOpen,
  Flag,
  HelpCircle,
  MousePointerClick,
  PlayCircle,
  type LucideIcon,
} from "lucide-react";

import type { JourneyStageId } from "../../data/journey";

export const JOURNEY_STAGE_ICONS: Record<JourneyStageId, LucideIcon> = {
  concept: BookOpen,
  demo: PlayCircle,
  simulation: MousePointerClick,
  quiz: HelpCircle,
  wrap: Flag,
};
