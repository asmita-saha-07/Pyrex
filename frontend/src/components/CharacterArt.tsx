/**
 * Dark-fantasy RPG SVG illustrations for Pyrex's 5 hero archetypes:
 * Mage, Swordmaster, Beast Tamer, Healer, and Wanderer ("Char for All").
 * Visually evolves across Stages 1–4 and renders equipped Event cosmetics.
 */

interface CharacterArtProps {
  characterClass: string | null | undefined;
  stage?: number;
  equippedCosmetics?: string[];
  size?: number;
  className?: string;
}

const CLASS_PALETTES: Record<
  string,
  { primary: string; secondary: string; glow: string; dark: string; eye: string }
> = {
  mage: {
    primary: '#A855F7',
    secondary: '#C084FC',
    glow: '#E9D5FF',
    dark: '#3B0764',
    eye: '#38BDF8',
  },
  swordmaster: {
    primary: '#EF4444',
    secondary: '#F87171',
    glow: '#FECACA',
    dark: '#450A0A',
    eye: '#FACC15',
  },
  beast_tamer: {
    primary: '#22C55E',
    secondary: '#4ADE80',
    glow: '#BBF7D0',
    dark: '#052E16',
    eye: '#FDE047',
  },
  healer: {
    primary: '#06B6D4',
    secondary: '#22D3EE',
    glow: '#CFFAFE',
    dark: '#083344',
    eye: '#F0FDFA',
  },
  wanderer: {
    primary: '#FF9600',
    secondary: '#FBBF24',
    glow: '#FEF08A',
    dark: '#451A03',
    eye: '#38BDF8',
  },
};

export function CharacterArt({
  characterClass,
  stage = 1,
  equippedCosmetics = [],
  size = 120,
  className = '',
}: CharacterArtProps) {
  const cls = characterClass && CLASS_PALETTES[characterClass] ? characterClass : 'wanderer';
  const pal = CLASS_PALETTES[cls];
  const clampedStage = Math.max(1, Math.min(4, stage));

  const hasCloak = equippedCosmetics.includes('starlight_cloak');
  const hasVisor = equippedCosmetics.includes('cyber_visor');
  const hasCrown = equippedCosmetics.includes('serpent_crown');
  const hasLantern = equippedCosmetics.includes('astral_lantern');
  const hasScarf = equippedCosmetics.includes('emerald_scarf');

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 140 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={`${cls.replace('_', ' ')} hero stage ${clampedStage}`}
    >
      {/* Background crest & Evolution Aura */}
      <circle cx="70" cy="74" r="56" fill="#0B1220" stroke={pal.primary} strokeWidth="2.5" strokeOpacity="0.45" />

      {clampedStage >= 2 && (
        <circle
          cx="70"
          cy="74"
          r="50"
          stroke={pal.secondary}
          strokeWidth="1.8"
          strokeDasharray="6 6"
          strokeOpacity="0.65"
        />
      )}

      {clampedStage >= 3 && (
        <>
          <circle cx="70" cy="74" r="44" fill={pal.primary} fillOpacity="0.12" />
          <path
            d="M22 74 L30 68 L30 80 Z M118 74 L110 68 L110 80 Z"
            fill={pal.secondary}
            fillOpacity="0.7"
          />
        </>
      )}

      {clampedStage >= 4 && (
        <>
          {/* Sovereign Astral Wings / Halo */}
          <path
            d="M38 66 C14 48, 12 24, 34 32 C26 46, 32 56, 46 60 Z"
            fill={pal.primary}
            fillOpacity="0.55"
            stroke={pal.glow}
            strokeWidth="1.5"
          />
          <path
            d="M102 66 C126 48, 128 24, 106 32 C114 46, 108 56, 94 60 Z"
            fill={pal.primary}
            fillOpacity="0.55"
            stroke={pal.glow}
            strokeWidth="1.5"
          />
          <ellipse
            cx="70"
            cy="22"
            rx="18"
            ry="4"
            stroke={pal.glow}
            strokeWidth="2.2"
            strokeOpacity="0.85"
          />
        </>
      )}

      {/* Equipped Starlight Cloak behind shoulders */}
      {hasCloak && (
        <g>
          <path
            d="M36 74 L24 122 L116 122 L104 74 Z"
            fill="#312E81"
            stroke="#818CF8"
            strokeWidth="2"
          />
          <circle cx="42" cy="106" r="1.8" fill="#E0E7FF" />
          <circle cx="96" cy="96" r="2" fill="#C7D2FE" />
          <circle cx="88" cy="112" r="1.5" fill="#FFFFFF" />
        </g>
      )}

      {/* Class Weapons / Companion Props */}
      {cls === 'mage' && (
        <g>
          <line x1="108" y1="38" x2="102" y2="120" stroke="#92400E" strokeWidth="4" strokeLinecap="round" />
          <circle cx="108" cy="36" r={clampedStage >= 3 ? 10 : 7.5} fill={pal.primary} stroke={pal.glow} strokeWidth="2" />
          <circle cx="108" cy="36" r="3.5" fill="#FFFFFF" />
        </g>
      )}

      {cls === 'swordmaster' && (
        <g>
          <path
            d="M104 108 L114 26 L120 34 L110 108 Z"
            fill={clampedStage >= 3 ? '#FDE047' : '#CBD5E1'}
            stroke={pal.primary}
            strokeWidth="2"
          />
          <rect x="98" y="102" width="18" height="4" rx="2" fill={pal.primary} />
          <rect x="105" y="106" width="4" height="12" rx="1.5" fill="#78350F" />
        </g>
      )}

      {cls === 'beast_tamer' && (
        <g>
          {/* Spirit Wolf / Python Crest Emblem on Shoulder */}
          <path
            d="M102 62 C116 56, 120 72, 110 82 C104 88, 116 96, 108 106"
            stroke={pal.secondary}
            strokeWidth="4.5"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="104" cy="60" r="5" fill={pal.primary} stroke="#052E16" strokeWidth="1.5" />
          <circle cx="106" cy="59" r="1.5" fill="#FDE047" />
        </g>
      )}

      {cls === 'healer' && (
        <g>
          <line x1="108" y1="42" x2="106" y2="120" stroke="#E2E8F0" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M108 30 V48 M99 39 H117" stroke={pal.secondary} strokeWidth="4" strokeLinecap="round" />
          <circle cx="108" cy="39" r="11" stroke={pal.glow} strokeWidth="1.5" strokeOpacity="0.6" />
        </g>
      )}

      {cls === 'wanderer' && (
        <g>
          <line x1="107" y1="46" x2="104" y2="120" stroke="#A16207" strokeWidth="3.8" strokeLinecap="round" />
          <polygon points="107,34 115,44 107,54 99,44" fill={pal.primary} stroke={pal.glow} strokeWidth="1.8" />
        </g>
      )}

      {/* Torso / Armor (Upgrades by Stage) */}
      <path
        d="M42 122 C44 92, 52 80, 70 80 C88 80, 96 92, 98 122 Z"
        fill={pal.dark}
        stroke={pal.primary}
        strokeWidth="2.8"
      />
      {/* Chest Crest & Pauldrons for Stage 2+ */}
      <path d="M70 84 L60 98 L70 112 L80 98 Z" fill={pal.primary} fillOpacity="0.85" stroke={pal.glow} strokeWidth="1.4" />
      {clampedStage >= 2 && (
        <>
          <path d="M40 86 C46 78, 56 78, 58 88 L44 94 Z" fill={pal.primary} stroke={pal.glow} strokeWidth="1.5" />
          <path d="M100 86 C94 78, 84 78, 82 88 L96 94 Z" fill={pal.primary} stroke={pal.glow} strokeWidth="1.5" />
        </>
      )}

      {/* Equipped Wayfarer Scarf */}
      {hasScarf && (
        <g>
          <rect x="52" y="76" width="36" height="9" rx="4" fill="#22C55E" stroke="#14532D" strokeWidth="1.8" />
          <path d="M78 82 L86 102 L77 104 L71 84 Z" fill="#16A34A" stroke="#14532D" strokeWidth="1.5" />
        </g>
      )}

      {/* Head / Hood / Helmet */}
      <circle cx="70" cy="58" r="20" fill="#FDE68A" stroke="#1E293B" strokeWidth="2.5" />
      {/* Hair / Class Headgear */}
      {cls === 'mage' ? (
        <path
          d="M46 54 L70 18 L94 54 Q70 48 46 54 Z"
          fill={pal.dark}
          stroke={pal.secondary}
          strokeWidth="2.2"
        />
      ) : cls === 'swordmaster' ? (
        <>
          <path d="M49 54 C52 34, 88 34, 91 54 C82 46, 58 46, 49 54 Z" fill="#1E293B" stroke={pal.primary} strokeWidth="2" />
          <rect x="48" y="45" width="44" height="5" rx="2.5" fill={pal.primary} />
        </>
      ) : cls === 'beast_tamer' ? (
        <>
          <path d="M50 52 C52 34, 88 34, 90 52 Z" fill="#14532D" stroke={pal.secondary} strokeWidth="2" />
          <polygon points="52,44 46,28 62,38" fill={pal.primary} stroke="#052E16" strokeWidth="1.8" />
          <polygon points="88,44 94,28 78,38" fill={pal.primary} stroke="#052E16" strokeWidth="1.8" />
        </>
      ) : cls === 'healer' ? (
        <>
          <path d="M48 56 C48 34, 92 34, 92 56 C86 44, 54 44, 48 56 Z" fill="#E0F2FE" stroke={pal.primary} strokeWidth="2" />
          <circle cx="70" cy="40" r="4.5" fill={pal.secondary} stroke="#FFFFFF" strokeWidth="1.5" />
        </>
      ) : (
        <path
          d="M48 56 C48 34, 92 34, 92 56 C82 46, 58 46, 48 56 Z"
          fill="#334155"
          stroke={pal.primary}
          strokeWidth="2.2"
        />
      )}

      {/* Eyes or Equipped Syntax Visor */}
      {hasVisor ? (
        <rect x="55" y="53" width="30" height="8" rx="4" fill="#06B6D4" fillOpacity="0.88" stroke="#ECFEFF" strokeWidth="1.8" />
      ) : (
        <>
          <circle cx="62" cy="58" r="3" fill="#0F172A" />
          <circle cx="63" cy="57" r="1" fill={pal.eye} />
          <circle cx="78" cy="58" r="3" fill="#0F172A" />
          <circle cx="79" cy="57" r="1" fill={pal.eye} />
        </>
      )}

      {/* Confident Smile */}
      <path d="M64 67 Q70 71 76 67" stroke="#78350F" strokeWidth="2" strokeLinecap="round" fill="none" />

      {/* Equipped Serpent Crown */}
      {hasCrown && (
        <path
          d="M54 39 L58 26 L65 34 L70 22 L75 34 L82 26 L86 39 Z"
          fill="#F59E0B"
          stroke="#FEF08A"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      )}

      {/* Equipped Astral Lantern Gadget */}
      {hasLantern && (
        <g>
          <circle cx="28" cy="54" r="10" fill="#A855F7" fillOpacity="0.28" />
          <polygon points="28,44 34,54 28,64 22,54" fill="#C084FC" stroke="#F3E8FF" strokeWidth="1.6" />
        </g>
      )}
    </svg>
  );
}
