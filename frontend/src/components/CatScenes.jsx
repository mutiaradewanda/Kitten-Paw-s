export function RoomBackdropSvg() {
  return (
    <svg viewBox="0 0 360 440" preserveAspectRatio="xMidYMin slice" fill="none">
      {/* Top-left hanging pendant lamp */}
      <line x1="68" y1="0" x2="68" y2="54" stroke="#8F553E" strokeWidth="1.6" />
      <path d="M68 50C59 52 54 64 55 76C56 84 61 88 68 88C75 88 80 84 81 76C82 64 77 52 68 50Z" fill="#BA7B60" />
      <ellipse cx="68" cy="87" rx="8" ry="2.2" fill="#9D6048" />

      {/* Top-right framed cat picture */}
      <g transform="translate(262, 114)">
        <rect x="0" y="0" width="40" height="44" rx="2" fill="#F8E9E1" stroke="#6E4432" strokeWidth="2.5" />
        <circle cx="20" cy="24" r="9" fill="#E89C78" opacity="0.45" />
        <path d="M14 27C14 22 17 19 20 19C23 19 26 22 26 27" fill="#3A312D" />
        <polygon points="15,21 15,15 19,19" fill="#E89C78" />
        <polygon points="25,21 25,15 21,19" fill="#1C1917" />
        <circle cx="29" cy="12" r="2.2" fill="#3A312D" />
      </g>

      {/* Left floor lamp peeking behind sofa */}
      <g transform="translate(18, 224)" opacity="0.55">
        <path d="M4 22L10 0H26L32 22H4Z" fill="#C48369" />
        <line x1="18" y1="22" x2="18" y2="80" stroke="#9B5E46" strokeWidth="2.5" />
      </g>
    </svg>
  );
}

function CatPose({ mode }) {
  if (mode === 'sleep') {
    return (
      <g transform="translate(110, 74)">
        <g transform="translate(-28, 42)">
          <circle cx="8" cy="8" r="8" fill="#E7A585" stroke="#4D352B" strokeWidth="1.3" />
          <path d="M3 5C6 4 10 7 13 6M4 11C7 12 11 9 14 10" stroke="#7A4B38" strokeWidth="1.2" strokeLinecap="round" />
        </g>
        <path d="M104 42C116 42 119 56 102 60C82 64 56 62 42 58" stroke="#1C1917" strokeWidth="7" strokeLinecap="round" fill="none" />
        <path d="M22 54C16 42 22 26 42 24C68 21 98 25 106 41C110 50 100 59 76 60C48 61 28 60 22 54Z" fill="#ECEEF1" />
        <path d="M26 54C36 58 64 60 92 56C82 60 44 61 26 54Z" fill="#CFD3D9" />
        <ellipse cx="26" cy="54" rx="10" ry="5" fill="#ECEEF1" />
        <ellipse cx="42" cy="56" rx="9" ry="4.5" fill="#DFE2E7" />
        <g transform="translate(4, 10)">
          <ellipse cx="24" cy="22" rx="18" ry="15" fill="#ECEEF1" />
          <path d="M8 15L6 2L19 11Z" fill="#E89C78" />
          <path d="M29 10L40 2L38 15Z" fill="#1C1917" />
          <path d="M8 15C13 13 18 16 19 22C13 24 8 21 8 15Z" fill="#E89C78" opacity="0.85" />
          <path d="M14 23C16 25 18 25 20 23" stroke="#1C1917" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M26 23C28 25 30 25 32 23" stroke="#1C1917" strokeWidth="1.6" strokeLinecap="round" />
          <polygon points="22,27 24,27 23,29" fill="#5C3B31" />
          <path d="M13 26L4 25M13 28L5 30M33 26L42 25M33 28L41 30" stroke="#4A423E" strokeWidth="1" strokeLinecap="round" />
        </g>
      </g>
    );
  }

  if (mode === 'relax') {
    return (
      <g transform="translate(76, 74)">
        <path d="M24 44C10 44 6 57 22 60C42 63 64 62 78 58" stroke="#1C1917" strokeWidth="7" strokeLinecap="round" fill="none" />
        <path d="M22 46C22 29 44 23 70 24C92 25 104 34 104 49C104 58 84 61 54 60C32 60 22 55 22 46Z" fill="#ECEEF1" />
        <path d="M36 55C56 59 84 58 98 54C88 60 54 61 36 55Z" fill="#CFD3D9" />
        <ellipse cx="96" cy="56" rx="11" ry="4.8" fill="#ECEEF1" />
        <ellipse cx="82" cy="58" rx="10" ry="4.5" fill="#DFE2E7" />
        <g transform="translate(72, 10)">
          <ellipse cx="22" cy="21" rx="17" ry="15" fill="#ECEEF1" />
          <path d="M7 13L5 2L17 10Z" fill="#E89C78" />
          <path d="M27 10L38 2L36 14Z" fill="#1C1917" />
          <path d="M26 11C31 11 36 15 36 21C31 22 27 18 26 11Z" fill="#1C1917" opacity="0.88" />
          <circle cx="15" cy="21" r="1.8" fill="#1C1917" />
          <circle cx="27" cy="21" r="1.8" fill="#1C1917" />
          <polygon points="20,25 22,25 21,27" fill="#5C3B31" />
          <path d="M11 25L2 24M11 27L3 29M31 25L40 24M31 27L39 29" stroke="#4A423E" strokeWidth="1" strokeLinecap="round" />
        </g>
        <g transform="translate(128, 42)">
          <circle cx="8" cy="8" r="8" fill="#E7A585" stroke="#4D352B" strokeWidth="1.3" />
          <path d="M3 5C6 4 10 7 13 6M4 11C7 12 11 9 14 10" stroke="#7A4B38" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      </g>
    );
  }

  if (mode === 'move') {
    return (
      <g transform="translate(88, 52)">
        <g transform="translate(-16, 62)">
          <circle cx="8" cy="8" r="8" fill="#E7A585" stroke="#4D352B" strokeWidth="1.3" />
          <path d="M3 5C6 4 10 7 13 6M4 11C7 12 11 9 14 10" stroke="#7A4B38" strokeWidth="1.2" strokeLinecap="round" />
        </g>
        <path d="M114 48C124 38 126 16 122 4" stroke="#1C1917" strokeWidth="7" strokeLinecap="round" fill="none" />
        <path d="M98 58L94 82H101L107 60Z" fill="#CFD3D9" />
        <path d="M108 58L113 82H120L116 56Z" fill="#ECEEF1" />
        <path d="M46 58L38 82H45L53 60Z" fill="#CFD3D9" />
        <path d="M58 58L60 82H67L66 56Z" fill="#ECEEF1" />
        <path d="M36 46C40 33 62 31 88 33C108 35 120 42 118 54C115 62 96 64 72 62C50 61 34 57 36 46Z" fill="#ECEEF1" />
        <g transform="translate(18, 18)">
          <ellipse cx="21" cy="20" rx="16" ry="14.5" fill="#ECEEF1" />
          <path d="M6 12L4 1L16 9Z" fill="#E89C78" />
          <path d="M25 9L36 1L34 13Z" fill="#1C1917" />
          <path d="M6 12C11 11 16 14 16 19C11 20 7 17 6 12Z" fill="#E89C78" opacity="0.9" />
          <circle cx="14" cy="20" r="1.8" fill="#1C1917" />
          <circle cx="25" cy="20" r="1.8" fill="#1C1917" />
          <polygon points="18.5,24 20.5,24 19.5,26" fill="#5C3B31" />
          <path d="M9 24L1 23M9 26L2 28M29 24L38 23M29 26L37 28" stroke="#4A423E" strokeWidth="1" strokeLinecap="round" />
        </g>
      </g>
    );
  }

  return (
    <g transform="translate(80, 56)">
      <g transform="translate(-14, 58)">
        <circle cx="8" cy="8" r="8" fill="#E7A585" stroke="#4D352B" strokeWidth="1.3" />
        <path d="M3 5C6 4 10 7 13 6M4 11C7 12 11 9 14 10" stroke="#7A4B38" strokeWidth="1.2" strokeLinecap="round" />
      </g>
      <path d="M28 48C14 48 6 42 2 30" stroke="#1C1917" strokeWidth="7" strokeLinecap="round" fill="none" />
      <path d="M32 54L26 78H33L40 56Z" fill="#CFD3D9" />
      <path d="M44 54L46 78H53L52 54Z" fill="#ECEEF1" />
      <path d="M84 54L82 78H89L92 56Z" fill="#CFD3D9" />
      <path d="M95 54L100 78H107L103 52Z" fill="#ECEEF1" />
      <path d="M26 48C26 36 42 30 68 30C92 30 108 35 108 48C108 58 92 60 66 60C42 60 26 57 26 48Z" fill="#ECEEF1" />
      <g transform="translate(86, 12)">
        <ellipse cx="20" cy="20" rx="16.5" ry="14.5" fill="#ECEEF1" />
        <path d="M6 12L5 1L16 9Z" fill="#E89C78" />
        <path d="M24 9L35 1L34 13Z" fill="#1C1917" />
        <path d="M24 10C29 10 34 14 34 20C29 21 25 17 24 10Z" fill="#1C1917" opacity="0.9" />
        <circle cx="14" cy="20" r="1.8" fill="#1C1917" />
        <circle cx="24" cy="20" r="1.8" fill="#1C1917" />
        <polygon points="18,24 20,24 19,26" fill="#5C3B31" />
        <path d="M10 24L2 23M10 26L3 28M28 24L37 23M28 26L36 28" stroke="#4A423E" strokeWidth="1" strokeLinecap="round" />
      </g>
    </g>
  );
}

export function LivingRoomSceneSvg({ mode }) {
  return (
    <svg viewBox="0 0 320 172" fill="none">
      {/* Cozy 3-cushion brown sofa */}
      <g transform="translate(14, 34)">
        <path d="M16 56L12 69H17L22 56Z" fill="#3A2820" />
        <path d="M178 56L182 69H187L183 56Z" fill="#3A2820" />
        <rect x="10" y="6" width="178" height="34" rx="8" fill="#AE765E" />
        <rect x="6" y="20" width="16" height="34" rx="6" fill="#9B634B" />
        <rect x="176" y="20" width="16" height="34" rx="6" fill="#9B634B" />
        <rect x="18" y="34" width="162" height="16" rx="5" fill="#B9826A" />
        <rect x="12" y="47" width="174" height="10" rx="4" fill="#99614A" />
        <line x1="72" y1="10" x2="72" y2="48" stroke="#8C5640" strokeWidth="1.3" />
        <line x1="126" y1="10" x2="126" y2="48" stroke="#8C5640" strokeWidth="1.3" />
        <circle cx="44" cy="22" r="1.8" fill="#7D4A35" />
        <circle cx="99" cy="22" r="1.8" fill="#7D4A35" />
        <circle cx="153" cy="22" r="1.8" fill="#7D4A35" />
      </g>

      {/* Botanical vase beside sofa */}
      <g transform="translate(210, 32)">
        <path d="M10 38C10 30 14 24 14 14M10 38C8 28 3 22 2 12M10 38C13 30 18 24 20 16" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
        <circle cx="14" cy="12" r="2.2" fill="#FFFFFF" opacity="0.85" />
        <circle cx="2" cy="11" r="2" fill="#FFFFFF" opacity="0.85" />
        <circle cx="20" cy="15" r="2" fill="#FFFFFF" opacity="0.85" />
        <path d="M4 38H16L18 60C18 64 14 66 10 66C6 66 2 64 2 60L4 38Z" fill="#96614A" />
      </g>

      {/* White 2-drawer nightstand */}
      <g transform="translate(242, 46)">
        <path d="M12 0L14 6H24L26 0L23 3H15L12 0Z" fill="#2A2421" />
        <rect x="12" y="5" width="14" height="9" rx="2" fill="#2A2421" />
        <path d="M8 44L4 58H8L12 44Z" fill="#99614A" />
        <path d="M36 44L40 58H36L32 44Z" fill="#99614A" />
        <rect x="2" y="13" width="40" height="32" rx="4" fill="#FFFFFF" />
        <line x1="2" y1="29" x2="42" y2="29" stroke="#E4DFDC" strokeWidth="1.3" />
        <circle cx="22" cy="21" r="2" fill="#4B3E38" />
        <circle cx="22" cy="37" r="2" fill="#4B3E38" />
      </g>

      {/* Grey perspective rug */}
      <polygon points="48,104 268,104 292,150 24,150" fill="#8C8588" />
      <polygon points="54,108 262,108 282,146 34,146" stroke="#A69FA2" strokeWidth="1.5" fill="none" />

      <CatPose mode={mode} />
    </svg>
  );
}

export function BackdropCatSvg() {
  return (
    <svg viewBox="0 0 190 150" fill="none">
      <g transform="translate(14, 10)">
        <path d="M14 96C4 102 0 108 0 112" stroke="#1C1917" strokeWidth="8" strokeLinecap="round" />
        <path d="M38 100L34 128H43L48 102Z" fill="#CFD3D9" />
        <path d="M50 100L54 128H63L59 100Z" fill="#ECEEF1" />
        <path d="M108 98L104 128H113L118 100Z" fill="#CFD3D9" />
        <path d="M120 98L126 128H135L130 96Z" fill="#ECEEF1" />
        <path d="M16 86C16 66 44 58 82 58C118 58 140 66 140 86C140 102 116 106 78 106C40 106 16 101 16 86Z" fill="#ECEEF1" />
        <g transform="translate(106, 26)">
          <ellipse cx="26" cy="25" rx="22" ry="19" fill="#ECEEF1" />
          <path d="M8 14L6 0L21 10Z" fill="#E89C78" />
          <path d="M32 10L47 0L45 15Z" fill="#1C1917" />
          <path d="M31 12C38 12 45 17 45 25C38 26 32 21 31 12Z" fill="#1C1917" opacity="0.9" />
          <circle cx="18" cy="25" r="2.2" fill="#1C1917" />
          <circle cx="32" cy="25" r="2.2" fill="#1C1917" />
          <polygon points="24,30 27,30 25.5,32.5" fill="#5C3B31" />
          <path d="M12 30L1 29M12 33L2 36M38 30L49 29M38 33L48 36" stroke="#4A423E" strokeWidth="1.3" strokeLinecap="round" />
        </g>
      </g>
      <g transform="translate(104, 122)">
        <circle cx="12" cy="12" r="11" fill="#E7A585" stroke="#4D352B" strokeWidth="1.6" />
        <path d="M5 7C9 6 15 10 19 8M6 16C11 18 16 13 20 15" stroke="#7A4B38" strokeWidth="1.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function SoundIconSvg({ isMuted }) {
  if (isMuted) {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
        <line x1="22" y1="9" x2="16" y2="15" />
        <line x1="16" y1="9" x2="22" y2="15" />
      </svg>
    );
  }
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  );
}
