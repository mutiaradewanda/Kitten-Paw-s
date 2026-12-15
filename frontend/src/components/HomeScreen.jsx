import { useCallback, useEffect, useRef, useState } from 'react';
import { playMeowSound, playPourAndEatSound } from '../audio/catSounds.js';
import { FoodBowl } from './FoodBowl.jsx';
import { InteractiveCat2D } from './InteractiveCat2D.jsx';
import { PlayBall } from './PlayBall.jsx';
import { WibWallClock } from './WibWallClock.jsx';
import { SoundIconSvg } from './CatScenes.jsx';
import { miawApi } from '../api.js';
import {
  checkAndSendReminders,
  getNotificationPermission,
  requestNotificationPermission,
  showSystemNotification,
  syncPushSubscription,
} from '../notifications/reminderScheduler.js';

const BALL_HOME_X = -104;
const BALL_HOME_Z = 96;
const BALL_MIN_Z = -88;
const BALL_GRAVITY = 760;

const CAT_PHRASES = [
  'hai apa kabar hari ini ~miaw',
  'apa harimu menyenangkan? ~miaw',
  'aku lapar ~miaw',
];

// Rutinitas alami kucing rumahan saat terjaga sebelum tidur siang
const AUTO_ROUTINE = [
  { behavior: 'walk', durationMs: 9000 },
  { behavior: 'idle', durationMs: 6500 },
  { behavior: 'stretch', durationMs: 5000 },
  { behavior: 'walk', durationMs: 8500 },
  { behavior: 'idle', durationMs: 7500 },
  { behavior: 'stretch', durationMs: 5000 },
  { behavior: 'nap', durationMs: 0 },
];

export function HomeScreen({
  catState,
  catPhase,
  notifications,
  formState = null,
  onToggleMute,
  onFeedCat,
  onStartEating,
  onStartNap,
  onWakeUpCat,
  onInterruptForPlay,
  onGoToCalendar,
  onError,
}) {
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const [behavior, setBehavior] = useState(
    catPhase || (prefersReducedMotion ? 'idle' : 'walk')
  );
  const [posX, setPosX] = useState(catPhase === 'eat' ? 38 : -14);
  const [posZ, setPosZ] = useState(catPhase === 'eat' ? 4 : 0);
  const [facing, setFacing] = useState('right');
  const [speechText, setSpeechText] = useState('');
  const [isPouring, setIsPouring] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [notifPerm, setNotifPerm] = useState(getNotificationPermission);

  const [fetchPhase, setFetchPhase] = useState('idle'); // 'idle' | 'chasing' | 'carrying'
  const [catLiftState, setCatLiftState] = useState({
    liftY: 0,
    tilt: 0,
    lifted: false,
  });
  const [ballState, setBallState] = useState({
    x: BALL_HOME_X,
    z: BALL_HOME_Z,
    airH: 0,
    rot: 0,
    dragging: false,
  });

  const stageRef = useRef(null);
  const roomRef = useRef(null);
  const phraseIndexRef = useRef(0);
  const routineIndexRef = useRef(0);
  const speechTimeoutRef = useRef(null);
  const pourTimeoutRef = useRef(null);
  const fetchResumeTimeoutRef = useRef(null);
  const prevCatPhaseRef = useRef(catPhase);
  const walkTargetRef = useRef({ x: 28, z: -12 });
  const posXRef = useRef(catPhase === 'eat' ? 38 : -14);
  const posZRef = useRef(catPhase === 'eat' ? 4 : 0);
  const behaviorRef = useRef(behavior);
  behaviorRef.current = behavior;

  const fetchPhaseRef = useRef('idle');
  const catLiftRef = useRef({
    pointerDown: false,
    pointerId: null,
    active: false,
    falling: false,
    moved: false,
    liftY: 0,
    vLift: 0,
    tilt: 0,
    targetTilt: 0,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    lastTime: 0,
    holdTimer: null,
    landResumeTimer: null,
  });
  const ballRef = useRef({
    x: BALL_HOME_X,
    z: BALL_HOME_Z,
    airH: 0,
    vx: 0,
    vz: 0,
    vAir: 0,
    rot: 0,
    dragging: false,
  });
  const dragMetaRef = useRef({
    active: false,
    moved: false,
    startClientX: 0,
    startClientY: 0,
    lastClientX: 0,
    lastClientY: 0,
    lastTime: 0,
    vx: 0,
    vz: 0,
  });

  const getBallBounds = useCallback(() => {
    const roomEl = roomRef.current;
    const stageEl = stageRef.current;
    const halfW = (roomEl?.clientWidth || 340) / 2;
    const minX = -Math.max(100, halfW - 22);
    const maxX = Math.max(96, halfW - 24);

    let maxZ = 140;
    if (roomEl && stageEl) {
      const roomRect = roomEl.getBoundingClientRect();
      const stageRect = stageEl.getBoundingClientRect();
      const extraBottom = stageRect.bottom - roomRect.bottom;
      maxZ = Math.max(36, Math.min(240, Math.round(extraBottom - 6)));
    }

    const homeX = Math.max(minX + 14, BALL_HOME_X);
    const homeZ = Math.max(24, maxZ - 8);
    return {
      minX,
      maxX,
      minZ: BALL_MIN_Z,
      maxZ,
      homeX,
      homeZ,
    };
  }, []);

  const showSpeech = useCallback((text, durationMs = 3000) => {
    if (speechTimeoutRef.current) clearTimeout(speechTimeoutRef.current);
    setSpeechText(text);
    speechTimeoutRef.current = setTimeout(() => {
      setSpeechText('');
    }, durationMs);
  }, []);

  useEffect(() => {
    const prevPhase = prevCatPhaseRef.current;
    prevCatPhaseRef.current = catPhase;
    if (catPhase) {
      setIsPouring(false);
      if (catPhase === 'eat') {
        setFacing('right');
        posXRef.current = 38;
        posZRef.current = 4;
        setPosX(38);
        setPosZ(4);
      }
      setBehavior(catPhase);
      if (prevPhase === 'eat' && catPhase === 'stretch') {
        showSpeech('kenyang sekali ~miaw', 3000);
      }
    } else if (
      prevPhase &&
      fetchPhaseRef.current === 'idle' &&
      !catLiftRef.current.active &&
      !catLiftRef.current.falling
    ) {
      routineIndexRef.current = 0;
      setBehavior(prefersReducedMotion ? 'idle' : 'walk');
    }
  }, [catPhase, prefersReducedMotion, showSpeech]);

  // Place resting ball cleanly near the front floor above navbar on initial layout
  useEffect(() => {
    if (fetchPhaseRef.current !== 'idle' || ballRef.current.dragging) return;
    const { homeX, homeZ } = getBallBounds();
    ballRef.current.x = homeX;
    ballRef.current.z = homeZ;
    setBallState((prev) => ({ ...prev, x: homeX, z: homeZ }));
  }, [getBallBounds]);

  useEffect(() => () => {
    if (pourTimeoutRef.current) clearTimeout(pourTimeoutRef.current);
    if (speechTimeoutRef.current) clearTimeout(speechTimeoutRef.current);
    if (fetchResumeTimeoutRef.current) clearTimeout(fetchResumeTimeoutRef.current);
    if (catLiftRef.current.holdTimer) clearTimeout(catLiftRef.current.holdTimer);
    if (catLiftRef.current.landResumeTimer) clearTimeout(catLiftRef.current.landResumeTimer);
  }, []);

  // Unified 60fps loop: 2.5D ball physics (left/right + back/front) + cat fetch + natural 2D rug stroll
  useEffect(() => {
    let rafId = null;
    let lastTs = performance.now();

    function step(now) {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const { minX, maxX, minZ, maxZ, homeX, homeZ } = getBallBounds();
      const b = ballRef.current;

      // 1. Ball 2.5D projectile, bounce, and floor roll physics
      if (!b.dragging && fetchPhaseRef.current !== 'carrying') {
        const isMoving =
          b.airH > 0 ||
          Math.abs(b.vAir) > 4 ||
          Math.abs(b.vx) > 4 ||
          Math.abs(b.vz) > 4;

        if (isMoving) {
          b.vAir -= BALL_GRAVITY * dt;
          b.airH += b.vAir * dt;
          b.x += b.vx * dt;
          b.z += b.vz * dt;
          b.rot += b.vx * dt * 2.2;

          if (b.x < minX) {
            b.x = minX;
            b.vx = Math.abs(b.vx) * 0.55;
          } else if (b.x > maxX) {
            b.x = maxX;
            b.vx = -Math.abs(b.vx) * 0.55;
          }

          if (b.z < minZ) {
            b.z = minZ;
            b.vz = Math.abs(b.vz) * 0.5;
          } else if (b.z > maxZ) {
            b.z = maxZ;
            b.vz = -Math.abs(b.vz) * 0.5;
          }

          if (b.airH <= 0) {
            b.airH = 0;
            if (Math.abs(b.vAir) > 65) {
              b.vAir = -b.vAir * 0.48;
            } else {
              b.vAir = 0;
            }
            const damp = Math.pow(0.05, dt);
            b.vx *= damp;
            b.vz *= damp;
            if (Math.abs(b.vx) < 6 && Math.abs(b.vz) < 6 && b.vAir === 0) {
              b.vx = 0;
              b.vz = 0;
            }
          }

          setBallState({ x: b.x, z: b.z, airH: b.airH, rot: b.rot, dragging: false });
        }
      }

      // 2. Cat lift/carry sway & gravity drop, fetch chase/return, or autonomous 2D stroll
      const lift = catLiftRef.current;
      if (lift.active) {
        lift.targetTilt *= Math.pow(0.06, dt);
        lift.tilt += (lift.targetTilt - lift.tilt) * Math.min(1, 14 * dt);
        setCatLiftState({ liftY: lift.liftY, tilt: lift.tilt, lifted: true });
      } else if (lift.falling) {
        lift.vLift += 980 * dt;
        lift.liftY += lift.vLift * dt;
        lift.tilt += (0 - lift.tilt) * Math.min(1, 12 * dt);

        if (lift.liftY >= 0) {
          lift.liftY = 0;
          lift.vLift = 0;
          lift.tilt = 0;
          lift.targetTilt = 0;
          lift.falling = false;
          setCatLiftState({ liftY: 0, tilt: 0, lifted: false });

          behaviorRef.current = 'idle';
          setBehavior('idle');
          showSpeech('hup! mendarat ~miaw', 1800);

          if (lift.landResumeTimer) clearTimeout(lift.landResumeTimer);
          lift.landResumeTimer = setTimeout(() => {
            if (
              !catLiftRef.current.active &&
              !catLiftRef.current.falling &&
              fetchPhaseRef.current === 'idle' &&
              behaviorRef.current === 'idle'
            ) {
              setBehavior(prefersReducedMotion ? 'idle' : 'walk');
            }
          }, 1800);
        } else {
          setCatLiftState({ liftY: lift.liftY, tilt: lift.tilt, lifted: false });
        }
      } else if (fetchPhaseRef.current === 'chasing') {
        const dirX = b.x >= posXRef.current ? 1 : -1;
        setFacing(dirX > 0 ? 'right' : 'left');
        const mouthTargetX = Math.max(minX + 24, Math.min(maxX - 24, b.x - dirX * 36));
        const targetZ = Math.max(minZ, Math.min(maxZ, b.z));
        const dx = mouthTargetX - posXRef.current;
        const dz = targetZ - posZRef.current;
        const dist = Math.hypot(dx, dz);

        if (dist > 5) {
          const stepLen = Math.min(dist, 132 * dt);
          posXRef.current += (dx / dist) * stepLen;
          posZRef.current += (dz / dist) * stepLen;
          setPosX(posXRef.current);
          setPosZ(posZRef.current);
        } else if (b.airH <= 22) {
          b.vx = 0;
          b.vz = 0;
          b.vAir = 0;
          b.airH = 0;
          fetchPhaseRef.current = 'carrying';
          setFetchPhase('carrying');
          showSpeech('dapat bolanya! ~miaw', 1800);
        }
      } else if (fetchPhaseRef.current === 'carrying') {
        const returnCatX = Math.max(minX + 32, Math.min(maxX - 32, homeX + 36));
        const returnCatZ = homeZ;
        const dx = returnCatX - posXRef.current;
        const dz = returnCatZ - posZRef.current;
        const dist = Math.hypot(dx, dz);

        if (dist > 5) {
          setFacing(dx >= 0 ? 'right' : 'left');
          const stepLen = Math.min(dist, 106 * dt);
          posXRef.current += (dx / dist) * stepLen;
          posZRef.current += (dz / dist) * stepLen;
          setPosX(posXRef.current);
          setPosZ(posZRef.current);
        } else {
          posXRef.current = returnCatX;
          posZRef.current = returnCatZ;
          setPosX(returnCatX);
          setPosZ(returnCatZ);
          setFacing('left');
          b.x = homeX;
          b.z = homeZ;
          b.airH = 14;
          b.vx = 0;
          b.vz = 0;
          b.vAir = -10;
          b.dragging = false;
          setBallState({ x: b.x, z: b.z, airH: b.airH, rot: b.rot, dragging: false });

          fetchPhaseRef.current = 'idle';
          setFetchPhase('idle');
          behaviorRef.current = 'idle';
          setBehavior('idle');
          playMeowSound(catState.isMuted);
          showSpeech('ini bolanya, lempar lagi! ~miaw', 2600);

          if (fetchResumeTimeoutRef.current) clearTimeout(fetchResumeTimeoutRef.current);
          fetchResumeTimeoutRef.current = setTimeout(() => {
            if (fetchPhaseRef.current === 'idle' && behaviorRef.current === 'idle') {
              setBehavior(prefersReducedMotion ? 'idle' : 'walk');
            }
          }, 2600);
        }
      } else if (
        !prefersReducedMotion &&
        behaviorRef.current === 'walk' &&
        !isPouring &&
        !lift.active &&
        !lift.falling
      ) {
        const tgt = walkTargetRef.current;
        const dx = tgt.x - posXRef.current;
        const dz = tgt.z - posZRef.current;
        const dist = Math.hypot(dx, dz);

        if (dist < 4) {
          // Pick next random point across sofa, rug, and front floor above navbar
          walkTargetRef.current = {
            x: minX + 36 + Math.random() * Math.max(40, maxX - minX - 72),
            z: minZ + 12 + Math.random() * Math.max(40, maxZ - minZ - 20),
          };
        } else {
          if (Math.abs(dx) > 2) {
            setFacing(dx >= 0 ? 'right' : 'left');
          }
          const stepLen = Math.min(dist, 24 * dt);
          posXRef.current += (dx / dist) * stepLen;
          posZRef.current += (dz / dist) * stepLen;
          setPosX(posXRef.current);
          setPosZ(posZRef.current);
        }
      }

      rafId = requestAnimationFrame(step);
    }

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [prefersReducedMotion, isPouring, getBallBounds, showSpeech, catState.isMuted]);

  // Autonomous organic behavior scheduler when cat is awake & not playing fetch
  useEffect(() => {
    if (prefersReducedMotion || catPhase || fetchPhase !== 'idle' || catLiftState.lifted) {
      return undefined;
    }
    let timerId = null;

    function scheduleNext() {
      const currentStep = AUTO_ROUTINE[routineIndexRef.current % AUTO_ROUTINE.length];
      timerId = setTimeout(() => {
        if (
          !catPhase &&
          !isPouring &&
          fetchPhaseRef.current === 'idle' &&
          !catLiftRef.current.active &&
          !catLiftRef.current.falling
        ) {
          routineIndexRef.current += 1;
          const nextStep = AUTO_ROUTINE[routineIndexRef.current % AUTO_ROUTINE.length];
          if (nextStep.behavior === 'nap') {
            routineIndexRef.current = 0;
            onStartNap?.();
            return;
          }
          setBehavior(nextStep.behavior);
        }
        scheduleNext();
      }, currentStep.durationMs);
    }

    scheduleNext();
    return () => {
      if (timerId) clearTimeout(timerId);
    };
  }, [prefersReducedMotion, isPouring, catPhase, fetchPhase, catLiftState.lifted, onStartNap]);

  // Close notification popover on Escape
  useEffect(() => {
    if (!isNotifOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setIsNotifOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isNotifOpen]);

  function launchBall(vx, vz, vAir) {
    const b = ballRef.current;
    b.vx = vx;
    b.vz = vz;
    b.vAir = vAir;
    b.dragging = false;
    setBallState({ x: b.x, z: b.z, airH: b.airH, rot: b.rot, dragging: false });

    if (catPhase === 'eat' || isPouring) {
      showSpeech('sebentar ya, lagi makan ~miaw', 2400);
      return;
    }

    if (catPhase === 'sleep' || catPhase === 'stretch') {
      onInterruptForPlay?.();
    }
    if (fetchResumeTimeoutRef.current) clearTimeout(fetchResumeTimeoutRef.current);

    fetchPhaseRef.current = 'chasing';
    setFetchPhase('chasing');
    behaviorRef.current = 'run';
    setBehavior('run');
    showSpeech('wah bola! aku kejar ~miaw', 2200);
  }

  function tossBallAcrossRoom() {
    if (fetchPhaseRef.current === 'carrying') return;
    const { minX, maxX, minZ, maxZ } = getBallBounds();
    const b = ballRef.current;
    const goRight = b.x < 0;
    const goBack = b.z > -20;
    const targetX = goRight
      ? 14 + Math.random() * Math.max(20, maxX - 14)
      : minX + 12 + Math.random() * Math.max(20, Math.abs(minX) - 36);
    const targetZ = goBack
      ? minZ + Math.random() * 28
      : 10 + Math.random() * (maxZ - 10);
    const vAir = 280;
    const flightTime = (2 * vAir) / BALL_GRAVITY;
    const vx = (targetX - b.x) / flightTime;
    const vz = (targetZ - b.z) / flightTime;
    launchBall(vx, vz, vAir);
  }

  function handleBallPointerDown(e) {
    if (fetchPhaseRef.current === 'carrying') return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const b = ballRef.current;
    b.vx = 0;
    b.vz = 0;
    b.vAir = 0;
    b.dragging = true;
    setBallState({ x: b.x, z: b.z, airH: b.airH, rot: b.rot, dragging: true });

    dragMetaRef.current = {
      active: true,
      moved: false,
      startClientX: e.clientX,
      startClientY: e.clientY,
      lastClientX: e.clientX,
      lastClientY: e.clientY,
      lastTime: performance.now(),
      vx: 0,
      vz: 0,
    };
  }

  function handleBallPointerMove(e) {
    const drag = dragMetaRef.current;
    if (!drag.active) return;
    const now = performance.now();
    const dt = Math.max(0.008, (now - drag.lastTime) / 1000);
    const dx = e.clientX - drag.lastClientX;
    const dy = e.clientY - drag.lastClientY;

    if (Math.hypot(e.clientX - drag.startClientX, e.clientY - drag.startClientY) > 6) {
      drag.moved = true;
    }

    const { minX, maxX, minZ, maxZ } = getBallBounds();
    const b = ballRef.current;
    b.x = Math.max(minX, Math.min(maxX, b.x + dx));
    b.z = Math.max(minZ, Math.min(maxZ, b.z + dy));
    b.airH = 14;
    b.rot += dx * 2;

    drag.vx = dx / dt;
    drag.vz = dy / dt;
    drag.lastClientX = e.clientX;
    drag.lastClientY = e.clientY;
    drag.lastTime = now;

    setBallState({ x: b.x, z: b.z, airH: b.airH, rot: b.rot, dragging: true });
  }

  function handleBallPointerUp(e) {
    const drag = dragMetaRef.current;
    if (!drag.active) return;
    drag.active = false;
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignore if pointer capture already released
    }

    if (!drag.moved) {
      tossBallAcrossRoom();
      return;
    }

    const vx = Math.max(-440, Math.min(440, drag.vx));
    const vz = Math.max(-240, Math.min(240, drag.vz));
    const throwSpeed = Math.hypot(vx, vz);
    const vAir = throwSpeed > 60 ? Math.min(290, 120 + throwSpeed * 0.35) : 20;
    launchBall(vx, vz, vAir);
  }

  function handleCatClick() {
    playMeowSound(catState.isMuted);
    const phrase = CAT_PHRASES[phraseIndexRef.current % CAT_PHRASES.length];
    phraseIndexRef.current += 1;
    showSpeech(phrase, 3200);
    if (behavior === 'sleep' || catPhase === 'sleep') {
      onWakeUpCat?.();
      setBehavior('stretch');
    } else if (behavior === 'walk') {
      setBehavior('idle');
    }
  }

  function handleCatPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    if (isPouring || catPhase === 'eat' || behaviorRef.current === 'eat') return;

    const lift = catLiftRef.current;
    if (lift.holdTimer) clearTimeout(lift.holdTimer);
    if (lift.landResumeTimer) clearTimeout(lift.landResumeTimer);

    lift.pointerDown = true;
    lift.pointerId = e.pointerId;
    lift.active = false;
    lift.falling = false;
    lift.moved = false;
    lift.startX = e.clientX;
    lift.startY = e.clientY;
    lift.lastX = e.clientX;
    lift.lastY = e.clientY;
    lift.lastTime = performance.now();

    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }

    lift.holdTimer = setTimeout(() => {
      if (!lift.pointerDown || lift.moved) return;

      if (fetchResumeTimeoutRef.current) clearTimeout(fetchResumeTimeoutRef.current);
      if (fetchPhaseRef.current !== 'idle') {
        fetchPhaseRef.current = 'idle';
        setFetchPhase('idle');
        const { homeX, homeZ } = getBallBounds();
        ballRef.current = {
          x: homeX,
          z: homeZ,
          airH: 0,
          vx: 0,
          vz: 0,
          vAir: 0,
          rot: 0,
          dragging: false,
        };
        setBallState({ x: homeX, z: homeZ, airH: 0, rot: 0, dragging: false });
      }

      if (
        catPhase === 'sleep' ||
        catPhase === 'stretch' ||
        behaviorRef.current === 'sleep' ||
        behaviorRef.current === 'stretch'
      ) {
        onInterruptForPlay?.();
      }

      lift.active = true;
      lift.falling = false;
      lift.liftY = -44;
      lift.vLift = 0;
      lift.tilt = 0;
      lift.targetTilt = 0;
      lift.lastTime = performance.now();

      behaviorRef.current = 'lifted';
      setBehavior('lifted');
      setCatLiftState({ liftY: -44, tilt: 0, lifted: true });
      playMeowSound(catState.isMuted);
      showSpeech('miaw! aku diangkat ~', 2200);
    }, 280);
  }

  function handleCatPointerMove(e) {
    const lift = catLiftRef.current;
    if (!lift.pointerDown || (lift.pointerId != null && e.pointerId !== lift.pointerId)) {
      return;
    }

    if (!lift.active) {
      const distFromStart = Math.hypot(e.clientX - lift.startX, e.clientY - lift.startY);
      if (distFromStart > 8) {
        lift.moved = true;
        if (lift.holdTimer) {
          clearTimeout(lift.holdTimer);
          lift.holdTimer = null;
        }
      }
      return;
    }

    const now = performance.now();
    const dt = Math.max(0.008, (now - lift.lastTime) / 1000);
    const dx = e.clientX - lift.lastX;
    const dy = e.clientY - lift.lastY;
    const { minX, maxX } = getBallBounds();

    posXRef.current = Math.max(minX + 18, Math.min(maxX - 18, posXRef.current + dx));
    setPosX(posXRef.current);

    lift.liftY = Math.max(-155, Math.min(-24, lift.liftY + dy));

    const vx = dx / dt;
    lift.targetTilt = Math.max(-24, Math.min(24, vx * 0.055 + dx * 0.4));
    if (vx > 45 || dx > 3) {
      setFacing('right');
    } else if (vx < -45 || dx < -3) {
      setFacing('left');
    }

    lift.lastX = e.clientX;
    lift.lastY = e.clientY;
    lift.lastTime = now;
    setCatLiftState({ liftY: lift.liftY, tilt: lift.tilt, lifted: true });
  }

  function handleCatPointerUp(e) {
    const lift = catLiftRef.current;
    if (!lift.pointerDown) return;

    lift.pointerDown = false;
    lift.pointerId = null;
    if (lift.holdTimer) {
      clearTimeout(lift.holdTimer);
      lift.holdTimer = null;
    }

    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignore if pointer capture already released
    }

    if (lift.active) {
      lift.active = false;
      lift.falling = true;
      lift.vLift = 0;
      lift.targetTilt = 0;
      setCatLiftState((prev) => ({ ...prev, lifted: false }));
      return;
    }

    if (!lift.moved) {
      handleCatClick();
    }
  }

  async function handleBowlClick() {
    if (isPouring || behavior === 'eat' || catPhase === 'eat') return;

    if (catState.foodStock <= 0) {
      playMeowSound(catState.isMuted);
      showSpeech('aku lapar ~miaw, isi form dulu yuk!', 3400);
      return;
    }

    if (fetchResumeTimeoutRef.current) clearTimeout(fetchResumeTimeoutRef.current);
    if (fetchPhaseRef.current !== 'idle') {
      fetchPhaseRef.current = 'idle';
      setFetchPhase('idle');
      const { homeX, homeZ } = getBallBounds();
      ballRef.current = { x: homeX, z: homeZ, airH: 0, vx: 0, vz: 0, vAir: 0, rot: 0, dragging: false };
      setBallState({ x: homeX, z: homeZ, airH: 0, rot: 0, dragging: false });
    }

    setIsPouring(true);
    playPourAndEatSound(catState.isMuted);

    // Smoothly walk cat toward the food bowl on the right without flipping away
    setFacing('right');
    setBehavior('idle');
    posXRef.current = 38;
    posZRef.current = 4;
    setPosX(38);
    setPosZ(4);

    try {
      await onFeedCat();
      if (pourTimeoutRef.current) clearTimeout(pourTimeoutRef.current);
      pourTimeoutRef.current = setTimeout(() => {
        setIsPouring(false);
        setBehavior('eat');
        onStartEating?.();
        showSpeech('nyam nyam enak sekali ~miaw', 3000);
      }, 950);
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
                <p className="notif-empty">Belum ada deadline tugas. Tambahkan lewat Form Harian atau Kalender.</p>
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
                          Deadline: {n.deadlineDate}{n.deadlineTime ? ` · ${n.deadlineTime} WIB` : ''} ({n.status})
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

              {notifPerm !== 'unsupported' && (
                <div className="notif-os-box">
                  {notifPerm === 'granted' ? (
                    <div className="notif-os-row">
                      <span className="notif-os-status">Notif luar aktif (H-1 &amp; 21:00)</span>
                      <button
                        type="button"
                        className="notif-os-test-btn"
                        onClick={async () => {
                          await syncPushSubscription();
                          const pushRes = await miawApi.sendTestPush().catch(() => ({ sent: 0 }));
                          if (!pushRes?.sent) {
                            await showSystemNotification(
                              'Miaw! Beri makan aku dong, laper nih ~',
                              'Notif HP aktif! Aku bakal ingetin H-1 deadline tugas & Form Harian jam 21:00 WIB.',
                              'miaw-test'
                            );
                          }
                        }}
                      >
                        Tes
                      </button>
                    </div>
                  ) : notifPerm === 'denied' ? (
                    <p className="notif-os-denied">
                      Notif HP diblokir. Izinkan di pengaturan browser agar pengingat muncul.
                    </p>
                  ) : (
                    <button
                      type="button"
                      className="notif-os-enable-btn"
                      onClick={async () => {
                        const result = await requestNotificationPermission();
                        setNotifPerm(result);
                        if (result === 'granted') {
                          await showSystemNotification(
                            'Miaw! Aku siap nemenin kamu ~',
                            'Jangan lupa istirahat ya! Aku bakal ingetin H-1 deadline & Form Harian jam 21:00 WIB.',
                            'miaw-enabled'
                          );
                          await checkAndSendReminders({ notifications, formState });
                        }
                      }}
                    >
                      Aktifkan Notif HP (H-1 &amp; 21:00)
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      <div className="home-room-stage" ref={stageRef}>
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

        <div className="room-floor-area" ref={roomRef}>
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
            <PlayBall
              x={ballState.x}
              z={ballState.z}
              airH={ballState.airH}
              rotation={ballState.rot}
              isDragging={ballState.dragging}
              isHidden={fetchPhase === 'carrying'}
              onPointerDown={handleBallPointerDown}
              onPointerMove={handleBallPointerMove}
              onPointerUp={handleBallPointerUp}
              onClickToss={tossBallAcrossRoom}
            />
            <InteractiveCat2D
              behavior={behavior}
              posX={posX}
              posZ={posZ}
              liftY={catLiftState.liftY}
              carryTilt={catLiftState.tilt}
              isLifted={catLiftState.lifted}
              facing={facing}
              speechText={speechText}
              carryingBall={fetchPhase === 'carrying'}
              onPointerDown={handleCatPointerDown}
              onPointerMove={handleCatPointerMove}
              onPointerUp={handleCatPointerUp}
              onClickCat={handleCatClick}
            />
            <FoodBowl
              foodStock={catState.foodStock}
              isPouring={isPouring}
              isEating={behavior === 'eat'}
              onClickBowl={handleBowlClick}
            />
          </div>
        </div>

        <div className="home-spacer-bottom" aria-hidden="true" />
      </div>
    </section>
  );
}
