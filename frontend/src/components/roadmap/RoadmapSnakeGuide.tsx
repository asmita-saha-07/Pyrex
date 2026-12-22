interface RoadmapSnakeGuideProps {
  mood?: 'guiding' | 'excited' | 'boss';
  accentColor?: string;
  label?: string;
  className?: string;
}

/**
 * Animated pixel-RPG Python Snake Guide that winds alongside the learning path.
 * Never obscures lesson nodes or labels; respects prefers-reduced-motion.
 */
export function RoadmapSnakeGuide({
  mood = 'guiding',
  accentColor = '#58CC02',
  label = 'Pyrex Snake Guide',
  className = '',
}: RoadmapSnakeGuideProps) {
  const scalePrimary = mood === 'boss' ? '#FF9600' : '#58CC02';
  const scaleSecondary = mood === 'boss' ? '#FACC15' : '#89E219';
  const bellyColor = '#BEF264';

  return (
    <div
      className={`pointer-events-none select-none flex flex-col items-center ${className}`}
      aria-hidden="true"
    >
      <div className="roadmap-snake-float relative">
        <svg
          width="88"
          height="84"
          viewBox="0 0 88 84"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label={label}
        >
          {/* Ambient glow under snake */}
          <ellipse cx="44" cy="74" rx="28" ry="6" fill={accentColor} fillOpacity="0.22" />

          {/* Coiled pixel-RPG snake body */}
          <path
            d="M20 66 C14 54, 30 48, 44 52 C58 56, 72 52, 68 40 C65 31, 50 32, 42 30"
            stroke="#14532D"
            strokeWidth="15"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M20 66 C14 54, 30 48, 44 52 C58 56, 72 52, 68 40 C65 31, 50 32, 42 30"
            stroke={scalePrimary}
            strokeWidth="11"
            strokeLinecap="round"
            fill="none"
          />
          {/* Belly highlight */}
          <path
            d="M22 65 C18 56, 31 51, 44 54 C56 57, 68 53, 66 42"
            stroke={bellyColor}
            strokeWidth="3.5"
            strokeDasharray="4 4"
            strokeLinecap="round"
            fill="none"
          />

          {/* Tail tip wagging */}
          <circle cx="17" cy="68" r="4" fill={scaleSecondary} stroke="#14532D" strokeWidth="2" />

          {/* Snake Head */}
          <rect
            x="24"
            y="14"
            width="28"
            height="22"
            rx="10"
            fill={scalePrimary}
            stroke="#14532D"
            strokeWidth="2.5"
          />
          {/* Crown crest / pixel horn */}
          <path
            d="M34 14 L38 8 L42 14"
            fill={scaleSecondary}
            stroke="#14532D"
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {/* Expressive Eyes */}
          <circle cx="33" cy="23" r="4.2" fill="#FFFFFF" stroke="#14532D" strokeWidth="1.5" />
          <circle cx="44" cy="23" r="4.2" fill="#FFFFFF" stroke="#14532D" strokeWidth="1.5" />
          <circle cx="34" cy="23" r="2" fill="#0B101E" />
          <circle cx="45" cy="23" r="2" fill="#0B101E" />

          {/* Flickering Forked Tongue */}
          <g className="roadmap-snake-tongue">
            <path
              d="M24 27 L14 27 M14 27 L10 24 M14 27 L10 30"
              stroke="#FB7185"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>

          {/* Excitement sparkles when celebrating or at boss */}
          {mood !== 'guiding' && (
            <>
              <circle cx="62" cy="14" r="2.5" fill="#FACC15" />
              <circle cx="14" cy="14" r="2" fill="#38BDF8" />
            </>
          )}
        </svg>
      </div>
    </div>
  );
}
