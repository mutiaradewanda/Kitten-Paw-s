/**
 * Unified single-rig 2D calico cat SVG.
 * Every posture (walk, idle, stretch, sleep, eat) transitions smoothly
 * via CSS transforms on the same SVG parts so there is never an abrupt swap.
 */
const BEHAVIOR_LABELS = {
  eat: 'sedang makan',
  sleep: 'sedang tidur',
  stretch: 'sedang meregangkan badan',
  run: 'sedang berlari mengejar bola',
  lifted: 'sedang digendong',
  walk: 'sedang berjalan santai',
  idle: 'sedang santai',
};

export function InteractiveCat2D({
  behavior,
  posX,
  posZ = 0,
  liftY = 0,
  carryTilt = 0,
  isLifted = false,
  facing,
  speechText,
  carryingBall = false,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onClickCat,
}) {
  const flipScale = facing === 'left' ? -1 : 1;
  const depthScale = Math.max(0.75, Math.min(1.16, 1 + posZ * 0.0018));
  const stateLabel = BEHAVIOR_LABELS[behavior] || 'sedang santai';
  const isAirborne = isLifted || liftY < -1;
  const shadowScale = Math.max(0.45, 1 + liftY / 220);
  const shadowOpacity = Math.max(0.14, 0.32 * shadowScale);
  const localSwayDeg = facing === 'left' ? -carryTilt : carryTilt;

  return (
    <div
      className="cat-actor-track"
      style={{
        transform: `translate3d(${posX}px, ${posZ}px, 0) scale(${depthScale})`,
        zIndex: isAirborne ? 180 : Math.round(100 + posZ),
      }}
    >
      {speechText && (
        <div
          className="cat-speech-bubble"
          style={isAirborne ? { bottom: `${108 - liftY}px` } : undefined}
          role="status"
          aria-live="polite"
        >
          {speechText}
        </div>
      )}

      {behavior === 'sleep' && (
        <div className="cat-zzz" aria-hidden="true">
          <span>z</span><span>Z</span><span>z</span>
        </div>
      )}

      {behavior === 'eat' && (
        <div className="cat-hearts" aria-hidden="true">
          <span>♥</span>
        </div>
      )}

      {isAirborne && (
        <span
          className="cat-lift-shadow"
          style={{
            transform: `translateX(-50%) scale(${shadowScale})`,
            opacity: shadowOpacity,
          }}
          aria-hidden="true"
        />
      )}

      <button
        type="button"
        className={`cat-2d-btn cat-rig-state-${behavior} ${isLifted ? 'is-lifted' : ''}`}
        style={
          isAirborne
            ? {
                transform: `translate3d(0, ${liftY}px, 0) rotate(${carryTilt}deg)`,
                '--carry-sway': `${localSwayDeg.toFixed(2)}deg`,
              }
            : undefined
        }
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => {
          // Pointer taps are handled on pointerUp; keep keyboard Enter/Space working
          if (e.detail === 0) onClickCat?.();
        }}
        aria-label={`Kucing ${stateLabel}, ketuk untuk menyapa atau tekan lama untuk menggendong`}
      >
        <div className="cat-flip-box" style={{ transform: `scaleX(${flipScale})` }}>
          <svg className="cat-svg" viewBox="0 0 160 116" fill="none" aria-hidden="true">
            {/* Soft ground shadow that widens slightly when sleeping/stretching */}
            <ellipse className="rig-shadow" cx="80" cy="102" rx="46" ry="6.5" fill="rgba(58, 40, 32, 0.18)" />

            {/* Tail */}
            <g className="rig-tail-pivot">
              <g className="rig-tail-sway">
                <path
                  d="M40 65C22 64 13 49 16 32"
                  stroke="#1C1917"
                  strokeWidth="7.5"
                  strokeLinecap="round"
                />
              </g>
            </g>

            {/* Far legs */}
            <g className="rig-leg-back-far">
              <path d="M44 68L39 98H47L52 70Z" fill="#CFD3D9" />
            </g>
            <g className="rig-leg-front-far">
              <path d="M92 68L89 98H97L100 70Z" fill="#CFD3D9" />
            </g>

            {/* Torso + breathing */}
            <g className="rig-body-pose">
              <g className="rig-body-breathe">
                <path
                  d="M38 64C38 47 56 40 82 41C106 42 118 50 118 65C118 77 100 80 76 80C52 80 38 75 38 64Z"
                  fill="#ECEEF1"
                />
                <path d="M55 42C66 41 76 44 78 51C68 54 58 50 55 42Z" fill="#E89C78" opacity="0.9" />
              </g>
            </g>

            {/* Near legs */}
            <g className="rig-leg-back-near">
              <path d="M55 69L58 98H66L63 69Z" fill="#ECEEF1" />
            </g>
            <g className="rig-leg-front-near">
              <path d="M103 68L108 98H116L112 66Z" fill="#ECEEF1" />
            </g>

            {/* Head + Ears + Eyes + Whiskers */}
            <g className="rig-head-pose">
              <g className="rig-head-bob">
                <ellipse cx="118" cy="41" rx="18" ry="15.5" fill="#ECEEF1" />
                <path d="M103 32L101 19L113 28Z" fill="#E89C78" />
                <path d="M123 28L135 19L133 32Z" fill="#1C1917" />
                <path d="M122 29C128 29 133 34 133 41C127 42 123 37 122 29Z" fill="#1C1917" opacity="0.9" />

                {/* Open blinking eyes */}
                <g className="rig-eyes-open">
                  <circle cx="111" cy="41" r="2.1" fill="#1C1917" />
                  <circle cx="123" cy="41" r="2.1" fill="#1C1917" />
                </g>

                {/* Closed sleeping/happy eyes */}
                <g className="rig-eyes-closed">
                  <path d="M108 41.5C110 43.8 112.5 43.8 114.5 41.5" stroke="#1C1917" strokeWidth="1.7" strokeLinecap="round" />
                  <path d="M120 41.5C122 43.8 124.5 43.8 126.5 41.5" stroke="#1C1917" strokeWidth="1.7" strokeLinecap="round" />
                </g>

                <polygon points="116,45 118,45 117,47.5" fill="#C9735B" />
                <path d="M106 45L97 44M106 48L98 50M127 45L137 44M127 48L136 50" stroke="#4A423E" strokeWidth="1.1" strokeLinecap="round" />

                {carryingBall && (
                  <g transform="translate(122, 42) scale(0.55)">
                    <circle cx="14" cy="14" r="12" fill="#E87D55" stroke="#5C3826" strokeWidth="2.2" />
                    <path d="M5 10C9.5 8 18.5 8 23 11" stroke="#FFF3EC" strokeWidth="2.4" strokeLinecap="round" />
                    <path d="M4.5 16.5C10 14 18 14.5 23.5 17.5" stroke="#FFF3EC" strokeWidth="2.4" strokeLinecap="round" />
                  </g>
                )}
              </g>
            </g>
          </svg>
        </div>
      </button>
    </div>
  );
}
