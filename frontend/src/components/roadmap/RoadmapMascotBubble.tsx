import { useTheme } from '../../context/useTheme';
import { OwlMascot, type OwlMood } from '../OwlMascot';

interface RoadmapMascotBubbleProps {
  message: string;
  title?: string;
  mood?: OwlMood;
  align?: 'left' | 'right';
  accentColor?: string;
}

/**
 * Integrates Pyrex's existing OwlMascot (Pip) with an RPG speech bubble
 * near key milestones, current lessons, and boss checkpoints.
 */
export function RoadmapMascotBubble({
  message,
  title = 'PIP • GUIDE',
  mood = 'happy',
  align = 'left',
  accentColor = '#FF9600',
}: RoadmapMascotBubbleProps) {
  const { isLight } = useTheme();
  const isRight = align === 'right';

  return (
    <div
      className={`flex max-w-[280px] items-end gap-2.5 sm:max-w-[310px] ${
        isRight ? 'flex-row-reverse text-right' : 'flex-row text-left'
      }`}
    >
      <div className="shrink-0">
        <OwlMascot size={58} mood={mood} className="drop-shadow-lg" />
      </div>
      <div
        className="relative rounded-2xl border-2 bg-[#131F24]/95 px-3.5 py-2.5 shadow-xl"
        style={{ borderColor: `${accentColor}88` }}
      >
        <p
          className="font-pixel text-[8px] uppercase tracking-wider"
          style={{ color: isLight ? '#083358' : accentColor }}
        >
          {title}
        </p>
        <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-200">{message}</p>
      </div>
    </div>
  );
}
