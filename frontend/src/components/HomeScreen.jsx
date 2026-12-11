import { useCallback, useEffect, useRef, useState } from 'react';
import { playMeowSound, playPourAndEatSound } from '../audio/catSounds.js';
import { FoodBowl } from './FoodBowl.jsx';
import { InteractiveCat2D } from './InteractiveCat2D.jsx';
import { WibWallClock } from './WibWallClock.jsx';
import { SoundIconSvg } from './CatScenes.jsx';

const CAT_PHRASES = [
  'hai apa kabar hari ini ~miaw',
  'apa harimu menyenangkan? ~miaw',
  'aku lapar ~miaw',
];

// Natural autonomous cat routine without rolling
const AUTO_ROUTINE = [
  { behavior: 'walk', durationMs: 6200 },
  { behavior: 'idle', durationMs: 2800 },
  { behavior: 'stretch', durationMs: 3600 },
  { behavior: 'walk', durationMs: 5200 },
  { behavior: 'sleep', durationMs: 6500 },
  { behavior: 'stretch', durationMs: 3200 },
];

export function HomeScreen({
  catState,
  notifications,
  onToggleMute,
  onFeedCat,
  onGoToCalendar,
  onError,
}) {
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const [behavior, setBehavior] = useState(prefersReducedMotion ? 'idle' : 'walk');
  const [posX, setPosX] = useState(-14);
  const [facing, setFacing] = useState('right');
  const [speechText, setSpeechText] = useState('');
  const [isPouring, setIsPouring] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);

  const phraseIndexRef = useRef(0);
  const routineIndexRef = useRef(0);
  const speechTimeoutRef = useRef(null);
  const walkDirRef = useRef(1);
  const posXRef = useRef(-14);
  const behaviorRef = useRef(behavior);
  behaviorRef.current = behavior;

  const showSpeech = useCallback((text, durationMs = 3000) => {
    if (speechTimeoutRef.current) clearTimeout(speechTimeoutRef.current);
    setSpeechText(text);
    speechTimeoutRef.current = setTimeout(() => {
      setSpeechText('');
    }, durationMs);
  }, []);

  // Smooth 60fps walking movement across the rug (paused while pouring/eating)
  useEffect(() => {
    if (prefersReducedMotion) return undefined;
    let rafId = null;
    let lastTs = performance.now();

    function step(now) {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (behaviorRef.current === 'walk' && !isPouring) {
        let nextX = posXRef.current + walkDirRef.current * 24 * dt;
        if (nextX >= 34) {
          nextX = 34;
          walkDirRef.current = -1;
          setFacing('left');
        } else if (nextX <= -54) {
          nextX = -54;
          walkDirRef.current = 1;
          setFacing('right');
        }
        posXRef.current = nextX;
        setPosX(nextX);
      }
      rafId = requestAnimationFrame(step);
    }

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [prefersReducedMotion, isPouring]);

  // Autonomous organic behavior scheduler: randomly transitions to sleep, stretch, idle, walk
  useEffect(() => {
    if (prefersReducedMotion) return undefined;
    let timerId = null;

    function scheduleNext() {
      const currentStep = AUTO_ROUTINE[routineIndexRef.current % AUTO_ROUTINE.length];
      timerId = setTimeout(() => {
        if (behaviorRef.current !== 'eat' && !isPouring) {
          routineIndexRef.current += 1;
          const nextStep = AUTO_ROUTINE[routineIndexRef.current % AUTO_ROUTINE.length];
          setBehavior(nextStep.behavior);
        }
        scheduleNext();
      }, currentStep.durationMs);
    }

    scheduleNext();
    return () => {
      if (timerId) clearTimeout(timerId);
    };
  }, [prefersReducedMotion, isPouring]);

  // Close notification popover on Escape
  useEffect(() => {
    if (!isNotifOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setIsNotifOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isNotifOpen]);

  function handleCatClick() {
    playMeowSound(catState.isMuted);
    const phrase = CAT_PHRASES[phraseIndexRef.current % CAT_PHRASES.length];
    phraseIndexRef.current += 1;
    showSpeech(phrase, 3200);
    if (behavior === 'sleep') {
      setBehavior('stretch');
    } else if (behavior === 'walk') {
      setBehavior('idle');
    }
  }

  async function handleBowlClick() {
    if (isPouring || behavior === 'eat') return;

    if (catState.foodStock <= 0) {
      playMeowSound(catState.isMuted);
      showSpeech('aku lapar ~miaw, isi form dulu yuk!', 3400);
      return;
    }

    setIsPouring(true);
    playPourAndEatSound(catState.isMuted);

    // Smoothly walk cat toward the food bowl on the right without flipping away
    setFacing('right');
    walkDirRef.current = 1;
    setBehavior('idle');
    posXRef.current = 38;
    setPosX(38);

    try {
      await onFeedCat();
      setTimeout(() => {
        setIsPouring(false);
        setBehavior('eat');
        showSpeech('nyam nyam enak sekali ~miaw', 3000);
      }, 950);

      setTimeout(() => {
        setBehavior(prefersReducedMotion ? 'idle' : 'walk');
      }, 3800);
    } catch (err) {
      setIsPouring(false);
      onError(err.message);
    }
  }

  const notifCount = notifications.length;

  return (
    <section className="screen screen-home is-active" aria-labelledby="home-title">
      <header className="home-header">
        <button
          type="button"
          className="icon-btn icon-btn-light"
          aria-label={catState.isMuted ? 'Nyalakan suara kucing' : 'Matikan suara kucing'}
          aria-pressed={catState.isMuted}
          title="Suara kucing"
          onClick={onToggleMute}
        >
          <span aria-hidden="true">
            <SoundIconSvg isMuted={catState.isMuted} />
          </span>
        </button>

        <h1 className="screen-title screen-title-light" id="home-title">Home</h1>

        <div className="notif-anchor">
          <button
            type="button"
            className="icon-btn icon-btn-light notif-bell-btn"
            aria-label={`Notifikasi deadline tugas (${notifCount})`}
            aria-expanded={isNotifOpen}
            onClick={() => setIsNotifOpen((o) => !o)}
          >
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
            {notifCount > 0 && (
              <span className="notif-badge">{notifCount > 9 ? '9+' : notifCount}</span>
            )}
          </button>

          {isNotifOpen && (
            <div className="notif-popover" role="dialog" aria-label="Notifikasi deadline tugas">
              <div className="notif-popover-head">
                <strong>Deadline Tugas ({notifCount})</strong>
                <button
                  type="button"
                  className="notif-close-btn"
                  aria-label="Tutup notifikasi"
                  onClick={() => setIsNotifOpen(false)}
                >
                  ×
                </button>
              </div>
              {notifCount === 0 ? (
                <p className="notif-empty">Semua tugas sudah selesai!</p>
              ) : (
                <ul className="notif-list">
                  {notifications.slice(0, 5).map((n) => (
                    <li key={n.id} className={`notif-item urgency-${n.urgency}`}>
                      <button
                        type="button"
                        className="notif-item-btn"
                        onClick={() => {
                          setIsNotifOpen(false);
                          onGoToCalendar(n.deadlineDate);
                        }}
                      >
                        <span className="notif-item-title">{n.title}</span>
                        <span className="notif-item-meta">
                          Deadline: {n.deadlineDate} ({n.status})
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                className="notif-go-btn"
                onClick={() => {
                  setIsNotifOpen(false);
                  onGoToCalendar();
                }}
              >
                Buka Kalender Tugas
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="home-room-stage">
        <div className="wall-decor-row">
          <svg className="pendant-lamp-svg" width="44" height="82" viewBox="0 0 44 82" fill="none" aria-hidden="true">
            <line x1="22" y1="0" x2="22" y2="42" stroke="#8F553E" strokeWidth="1.6" />
            <path d="M22 39C13 41 8 52 9 64C10 72 15 76 22 76C29 76 34 72 35 64C36 52 31 41 22 39Z" fill="#BA7B60" />
            <ellipse cx="22" cy="75" rx="8" ry="2.2" fill="#9D6048" />
          </svg>

          <WibWallClock />

          <svg className="wall-art-svg" width="46" height="50" viewBox="0 0 40 44" fill="none" aria-hidden="true">
            <rect x="1.5" y="1.5" width="37" height="41" rx="2" fill="#F8E9E1" stroke="#6E4432" strokeWidth="2.5" />
            <circle cx="20" cy="24" r="9" fill="#E89C78" opacity="0.45" />
            <path d="M14 27C14 22 17 19 20 19C23 19 26 22 26 27" fill="#3A312D" />
            <polygon points="15,21 15,15 19,19" fill="#E89C78" />
            <polygon points="25,21 25,15 21,19" fill="#1C1917" />
          </svg>
        </div>

        <div className="room-floor-area">
          <svg className="room-furniture-svg" viewBox="0 0 340 165" fill="none" aria-hidden="true">
            <g transform="translate(12, 16)">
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

            <g transform="translate(212, 14)">
              <path d="M10 38C10 30 14 24 14 14M10 38C8 28 3 22 2 12M10 38C13 30 18 24 20 16" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" opacity="0.85" />
              <circle cx="14" cy="12" r="2.2" fill="#FFFFFF" />
              <circle cx="2" cy="11" r="2" fill="#FFFFFF" />
              <circle cx="20" cy="15" r="2" fill="#FFFFFF" />
              <path d="M4 38H16L18 60C18 64 14 66 10 66C6 66 2 64 2 60L4 38Z" fill="#96614A" />
            </g>

            <g transform="translate(250, 28)">
              <path d="M12 0L14 6H24L26 0L23 3H15L12 0Z" fill="#2A2421" />
              <rect x="12" y="5" width="14" height="9" rx="2" fill="#2A2421" />
              <path d="M8 44L4 58H8L12 44Z" fill="#99614A" />
              <path d="M36 44L40 58H36L32 44Z" fill="#99614A" />
              <rect x="2" y="13" width="40" height="32" rx="4" fill="#FFFFFF" />
              <line x1="2" y1="29" x2="42" y2="29" stroke="#E4DFDC" strokeWidth="1.3" />
              <circle cx="22" cy="21" r="2" fill="#4B3E38" />
              <circle cx="22" cy="37" r="2" fill="#4B3E38" />
            </g>

            <polygon points="36,92 254,92 276,144 14,144" fill="#8C8588" />
            <polygon points="42,96 248,96 266,140 24,140" stroke="#A69FA2" strokeWidth="1.5" fill="none" />
          </svg>

          <div className="room-actors-layer">
            <InteractiveCat2D
              behavior={behavior}
              posX={posX}
              facing={facing}
              speechText={speechText}
              onClickCat={handleCatClick}
            />
            <FoodBowl
              foodStock={catState.foodStock}
              isPouring={isPouring}
              onClickBowl={handleBowlClick}
            />
          </div>
        </div>

        <div className="home-spacer-bottom" aria-hidden="true" />
      </div>
    </section>
  );
}
