import {
  type AgentAvatarColor,
  type AgentAvatarShape,
  type AgentAvatarValue,
  getAgentAvatarTraits,
} from '@lobehub/ui';
import {
  BookOpen,
  CalendarCheck,
  Clock,
  Cloud,
  Compass,
  CreditCard,
  Gift,
  Headset,
  Inbox,
  LayoutGrid,
  Lightbulb,
  type LucideIcon,
  MessageSquareText,
  Package,
  Puzzle,
  ReceiptText,
  Rocket,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sprout,
  Star,
  Tag,
  Truck,
  Workflow,
} from 'lucide-react';

/**
 * Icon per stored shape. An agent's pick is saved as `agent-avatar:<shape>:<color>`, so the keys
 * stay those of `@lobehub/ui`; NorthCX draws each one as a line icon on a flat tile.
 */
export const AGENT_TILE_ICONS: Record<AgentAvatarShape, LucideIcon> = {
  bear: CalendarCheck,
  book: BookOpen,
  bowl: ShoppingBag,
  bulb: Lightbulb,
  bunny: Truck,
  capsule: Tag,
  cat: Package,
  chat: MessageSquareText,
  cloud: Cloud,
  cookie: ReceiptText,
  face: Headset,
  frog: CreditCard,
  ghost: Inbox,
  hex: Puzzle,
  lobot: Compass,
  magnifier: Search,
  mug: Clock,
  pudding: Gift,
  robot: Workflow,
  rocket: Rocket,
  shield: ShieldCheck,
  sprout: Sprout,
  star: Star,
  tile: LayoutGrid,
};

export interface AgentTileColor {
  background: string;
  icon: string;
}

/** Tile and icon color per stored color key. Every pair keeps at least 4.5:1 contrast. */
export const AGENT_TILE_COLORS: Record<AgentAvatarColor, AgentTileColor> = {
  cyan: { background: '#0f7f78', icon: '#ffffff' },
  geekblue: { background: '#12474c', icon: '#ffffff' },
  gray: { background: '#d3dddc', icon: '#13272a' },
  green: { background: '#7fe0d2', icon: '#0f2f33' },
  ink: { background: '#13272a', icon: '#ffffff' },
  magenta: { background: '#dff3ef', icon: '#0b5f5a' },
  orange: { background: '#ffb321', icon: '#0f2f33' },
  purple: { background: '#46595b', icon: '#ffffff' },
  red: { background: '#fff0cf', icon: '#7c4a00' },
  volcano: { background: '#7c4a00', icon: '#ffffff' },
};

/**
 * Colors drawn for an agent that picked none. Amber stands for a person everywhere in the
 * product, so an agent only wears it when someone chooses it.
 */
const SEEDED_COLORS: AgentAvatarColor[] = [
  'geekblue',
  'cyan',
  'green',
  'magenta',
  'purple',
  'gray',
];

/** The icon and color an agent id draws. The same id always gives the same tile. */
export const getAgentTileTraits = (seed: string): AgentAvatarValue => {
  const { phase, shape } = getAgentAvatarTraits(seed);

  return {
    // `phase` is a stable per-seed number of milliseconds spread over three seconds.
    color: SEEDED_COLORS[Math.round(Math.abs(phase) * 1000) % SEEDED_COLORS.length],
    shape,
  };
};
