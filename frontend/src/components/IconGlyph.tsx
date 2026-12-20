import {
  Sparkles,
  Film,
  Moon,
  Flame,
  Headphones,
  Compass,
  Clapperboard,
  Rocket,
  Heart,
  Gamepad2,
  Gem,
  Music,
  Star,
  CloudRain,
  Zap,
  Flower2,
  Award,
  Coffee,
  Popcorn,
  Gift,
  Circle,
  Brain,
  Palette,
  Drama,
  Grid2x2,
  Scale,
  EyeOff,
  Layers,
  User,
  BookOpen,
  Timer,
  Users,
  Disc3,
} from 'lucide-react';

/**
 * Shared Lucide SVG icon resolver for avatars, themes, games, memory tiles,
 * stickers, and virtual gifts — keeping 100% consistent stroke weight and size
 * with zero emoji characters used as UI icons.
 */
export function IconGlyph({
  name,
  size = 16,
  strokeWidth = 1.75,
  color,
}: {
  name?: string | null;
  size?: number;
  strokeWidth?: number;
  color?: string;
}) {
  const props = { size, strokeWidth, color, 'aria-hidden': true as const };

  switch ((name ?? '').toLowerCase()) {
    case 'spark':
    case 'sparkles': return <Sparkles {...props} />;
    case 'film':
    case 'cinema': return <Film {...props} />;
    case 'clapperboard': return <Clapperboard {...props} />;
    case 'moon': return <Moon {...props} />;
    case 'flame':
    case 'cozy':
    case 'truthordare': return <Flame {...props} />;
    case 'audio':
    case 'headphones': return <Headphones {...props} />;
    case 'compass': return <Compass {...props} />;
    case 'rocket':
    case 'space': return <Rocket {...props} />;
    case 'heart':
    case 'couplequiz': return <Heart {...props} />;
    case 'game':
    case 'gamepad':
    case 'gamepad2': return <Gamepad2 {...props} />;
    case 'gem': return <Gem {...props} />;
    case 'music': return <Music {...props} />;
    case 'star': return <Star {...props} />;
    case 'rainy':
    case 'cloudrain': return <CloudRain {...props} />;
    case 'neon':
    case 'zap': return <Zap {...props} />;
    case 'flower': return <Flower2 {...props} />;
    case 'award':
    case 'crown': return <Award {...props} />;
    case 'coffee': return <Coffee {...props} />;
    case 'popcorn': return <Popcorn {...props} />;
    case 'gift':
    case 'rose': return <Gift {...props} />;
    case 'uno':
    case 'prisma':
    case 'layers': return <Layers {...props} />;
    case 'song':
    case 'disc': return <Disc3 {...props} />;
    case 'friendship': return <Users {...props} />;
    case 'reaction':
    case 'timer': return <Timer {...props} />;
    case 'story':
    case 'book': return <BookOpen {...props} />;
    case 'tictactoe':
    case 'circle': return <Circle {...props} />;
    case 'trivia':
    case 'brain': return <Brain {...props} />;
    case 'pictionary':
    case 'palette': return <Palette {...props} />;
    case 'charades':
    case 'drama': return <Drama {...props} />;
    case 'memory':
    case 'grid': return <Grid2x2 {...props} />;
    case 'wouldyourather':
    case 'scale': return <Scale {...props} />;
    case 'neverhaveiever':
    case 'eyeoff': return <EyeOff {...props} />;
    default: return <User {...props} />;
  }
}

export const AVATAR_ICON_KEYS = [
  'spark', 'film', 'moon', 'audio', 'compass',
  'rocket', 'heart', 'game', 'gem', 'music',
] as const;
