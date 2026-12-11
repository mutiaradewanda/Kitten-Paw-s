/**
 * Interactive toy yarn ball that can be dragged/flung or tapped to toss
 * across the living room floor for the cat to chase and fetch back.
 */
export function PlayBallSvg({ className = '', rotation = 0 }) {
  return (
    <svg
      className={className}
      width="24"
      height="24"
      viewBox="0 0 28 28"
      fill="none"
      style={rotation ? { transform: `rotate(${rotation}deg)` } : undefined}
      aria-hidden="true"
    >
      <circle cx="14" cy="14" r="12" fill="#E87D55" stroke="#5C3826" strokeWidth="1.8" />
      <path d="M5 10C9.5 8 18.5 8 23 11" stroke="#FFF3EC" strokeWidth="2" strokeLinecap="round" />
      <path d="M4.5 16.5C10 14 18 14.5 23.5 17.5" stroke="#FFF3EC" strokeWidth="2" strokeLinecap="round" />
      <path d="M10 4.5C12.5 9.5 12.5 18.5 10 23.5" stroke="#C65A35" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="9.5" cy="9" r="2.2" fill="#FFF3EC" opacity="0.55" />
    </svg>
  );
}

export function PlayBall({
  x,
  z = 0,
  airH = 0,
  rotation,
  isDragging,
  isHidden,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onClickToss,
}) {
  if (isHidden) return null;

  const depthScale = Math.max(0.75, Math.min(1.16, 1 + z * 0.0018));
  const airScale = Math.max(0.55, 1 - airH / 220);

  return (
    <div
      className="play-ball-anchor"
      style={{
        transform: `translate3d(${x}px, ${z}px, 0) scale(${depthScale})`,
        zIndex: Math.round(100 + z + (airH > 6 ? 2 : 0)),
      }}
    >
      <span
        className="play-ball-shadow"
        style={{
          transform: `translateX(-50%) scale(${airScale})`,
          opacity: Math.max(0.18, 0.42 * airScale),
        }}
        aria-hidden="true"
      />
      <button
        type="button"
        className={`play-ball-btn ${isDragging ? 'is-dragging' : ''}`}
        style={{ transform: `translate3d(-50%, ${-airH}px, 0)` }}
        aria-label="Bola mainan kucing, seret atau ketuk untuk melempar"
        title="Lempar bola"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClickToss();
          }
        }}
      >
        <PlayBallSvg className="play-ball-svg" rotation={rotation} />
      </button>
    </div>
  );
}
