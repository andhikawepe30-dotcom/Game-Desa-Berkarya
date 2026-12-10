/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Camera, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActionButton } from './components/ActionButton';
import { type CameraPreset, VillageCanvas } from './components/VillageCanvas';
import { VirtualJoystick } from './components/VirtualJoystick';
import { villageAudio } from './game/audio';
import type { GamePhase, InteractableZone, Vec2 } from './game/types';
import { normalizeStickInput } from './game/villageLogic';

export default function App() {
  const [phase, setPhase] = useState<GamePhase>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'playing';
    }
    return 'title';
  });
  const [muted, setMuted] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('isometric');
  const [nearbyZone, setNearbyZone] = useState<InteractableZone | null>(null);
  const [bubbleText, setBubbleText] = useState<string | null>(null);
  const [stepCount, setStepCount] = useState(0);
  const [keyboardStick, setKeyboardStick] = useState<Vec2>({ x: 0, y: 0 });
  const [contextLost, setContextLost] = useState(false);

  const stickRef = useRef<Vec2>({ x: 0, y: 0 });
  const touchStickRef = useRef<Vec2>({ x: 0, y: 0 });
  const keysPressed = useRef<Set<string>>(new Set());
  const jumpRequestRef = useRef(false);
  const resetRequestRef = useRef(false);
  const bubbleTimerRef = useRef<number | null>(null);
  const messageIndexRef = useRef<Record<string, number>>({});

  // Sync body dataset.state for accessibility & automated checks
  useEffect(() => {
    document.body.dataset.state = phase;
  }, [phase]);

  const showBubble = useCallback((text: string) => {
    setBubbleText(text);
    if (bubbleTimerRef.current) {
      window.clearTimeout(bubbleTimerRef.current);
    }
    bubbleTimerRef.current = window.setTimeout(() => {
      setBubbleText(null);
    }, 3200);
  }, []);

  const syncCombinedInput = useCallback(() => {
    const keys = keysPressed.current;
    let kx = 0;
    let ky = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) kx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) ky += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) ky -= 1;

    const kNorm = normalizeStickInput(kx, ky, 0.05);
    setKeyboardStick(kNorm);

    const tx = touchStickRef.current.x;
    const ty = touchStickRef.current.y;
    const hasTouch = Math.hypot(tx, ty) > 0.05;
    stickRef.current = hasTouch ? { x: tx, y: ty } : kNorm;
  }, []);

  const handleJoystickChange = useCallback(
    (vec: Vec2) => {
      touchStickRef.current = vec;
      syncCombinedInput();
    },
    [syncCombinedInput],
  );

  const startGame = useCallback(() => {
    keysPressed.current.clear();
    touchStickRef.current = { x: 0, y: 0 };
    stickRef.current = { x: 0, y: 0 };
    setPhase('playing');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, []);

  const triggerPrimaryAction = useCallback(() => {
    if (phase !== 'playing') return;
    jumpRequestRef.current = true;
    if (nearbyZone) {
      const idx = messageIndexRef.current[nearbyZone.id] ?? 0;
      const msg = nearbyZone.messages[idx % nearbyZone.messages.length];
      messageIndexRef.current[nearbyZone.id] = idx + 1;
      villageAudio.playInteract(nearbyZone.id);
      showBubble(msg);
    }
  }, [nearbyZone, phase, showBubble]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      villageAudio.setMuted(next);
      return next;
    });
  }, []);

  const toggleCameraPreset = useCallback(() => {
    setCameraPreset((prev) => (prev === 'isometric' ? 'chase' : 'isometric'));
  }, []);

  const handleResetPosition = useCallback(() => {
    resetRequestRef.current = true;
    setPhase('playing');
    showBubble('Kembali ke tengah jalan kampung.');
  }, [showBubble]);

  // Global keyboard bindings & focus-loss release
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          startGame();
        }
        return;
      }

      if (e.key === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        setPhase((p) => (p === 'playing' ? 'paused' : p === 'paused' ? 'playing' : p));
        return;
      }

      if (e.code === 'KeyM') {
        toggleMute();
        return;
      }

      if (e.code === 'KeyC' && phase === 'playing') {
        toggleCameraPreset();
        return;
      }

      if (phase !== 'playing') return;

      if (
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        keysPressed.current.add(e.code);
        syncCombinedInput();
      } else if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        triggerPrimaryAction();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (keysPressed.current.delete(e.code)) {
        syncCombinedInput();
      }
    };

    const clearInputs = () => {
      keysPressed.current.clear();
      touchStickRef.current = { x: 0, y: 0 };
      stickRef.current = { x: 0, y: 0 };
      setKeyboardStick({ x: 0, y: 0 });
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', clearInputs);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', clearInputs);
    };
  }, [phase, startGame, syncCombinedInput, toggleCameraPreset, toggleMute, triggerPrimaryAction]);

  return (
    <main className="relative h-full w-full overflow-hidden select-none">
      {/* Isolated WebGL Viewport Container */}
      <VillageCanvas
        phase={phase}
        stickRef={stickRef}
        jumpRequestRef={jumpRequestRef}
        resetRequestRef={resetRequestRef}
        cameraPreset={cameraPreset}
        onNearbyZoneChange={setNearbyZone}
        onStepIncrement={() => setStepCount((s) => s + 1)}
        onContextLossChange={setContextLost}
      />

      {/* Context Lost Safe Recovery Banner */}
      {contextLost && (
        <div
          role="alert"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1c2618]/90 p-6 text-center text-[#fff8eb]"
        >
          <div className="max-w-xs rounded-2xl border-2 border-amber-300/40 bg-[#2c3b24] p-6">
            <h2 className="font-display text-xl font-bold">Memulihkan Layar 3D</h2>
            <p className="mt-2 text-sm text-amber-100/80">
              Grafis desa sedang disegarkan kembali untuk perangkat Anda.
            </p>
          </div>
        </div>
      )}

      {/* TITLE SCREEN OVERLAY */}
      {phase === 'title' && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-8">
          {/* Top-left Nusantara Emblem Lockup */}
          <div className="flex items-start justify-between">
            <div
              style={{
                backgroundColor: 'rgba(255, 249, 235, 0.94)',
                border: '2px solid #8c542b',
                boxShadow: '0 10px 28px rgba(45, 29, 14, 0.22)',
              }}
              className="pointer-events-auto max-w-sm rounded-2xl px-5 py-4 text-[#3b2313]"
            >
              <svg
                viewBox="0 0 240 44"
                className="h-9 w-auto"
                role="img"
                aria-label="Kampung Sebelah 3D"
              >
                <path
                  d="M4 22 L20 7 L36 22 L32 22 L32 36 L8 36 L8 22 Z"
                  fill="#c85a32"
                  stroke="#5c3317"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                <rect x="16" y="24" width="8" height="12" fill="#f7eedc" stroke="#5c3317" strokeWidth="1.8" />
                <text
                  x="46"
                  y="29"
                  fill="#3b2313"
                  fontFamily="Fredoka, sans-serif"
                  fontWeight="700"
                  fontSize="22"
                >
                  Kampung Sebelah
                </text>
              </svg>
              <p className="mt-1.5 text-sm font-medium text-[#6b4426]">
                Jalan-jalan santai keliling desa, sapa warung &amp; warga.
              </p>
              <button
                type="button"
                data-start="true"
                onClick={startGame}
                style={{
                  backgroundColor: '#d95d24',
                  boxShadow: '0 4px 0 #8c320b',
                }}
                className="font-display mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3 text-base font-bold text-white transition-transform active:translate-y-0.5 hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700"
              >
                <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                <span>Mulai Jelajah</span>
              </button>
            </div>
          </div>

          {/* Flat borderless bottom safe control hint */}
          <div className="flex justify-center pb-1">
            <p
              style={{ textShadow: '0 1px 4px rgba(18, 28, 14, 0.85)' }}
              className="text-center text-xs sm:text-sm font-semibold text-white"
            >
              Joystick / WASD Gerak · Geser Layar Putar Kamera · Tombol Aksi / Spasi Lompat
            </p>
          </div>
        </div>
      )}

      {/* PLAYING HUD OVERLAY (Pointer pass-through, >= 85% open viewport) */}
      {phase === 'playing' && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
          {/* Top bar: Compact location cluster + utility buttons */}
          <div className="flex items-start justify-between gap-3">
            <div
              style={{
                backgroundColor: 'rgba(255, 249, 235, 0.92)',
                border: '2px solid #8c542b',
                boxShadow: '0 6px 18px rgba(32, 24, 14, 0.18)',
              }}
              className="pointer-events-auto rounded-xl px-3.5 py-2 text-[#3b2313]"
            >
              <div className="font-display text-sm sm:text-base font-bold leading-tight">
                {nearbyZone ? nearbyZone.label : 'Jalan Desa'}
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-xs font-semibold text-[#784f2f] tabular-nums">
                <span>Langkah {stepCount}</span>
                <span aria-hidden="true">·</span>
                <span>{cameraPreset === 'isometric' ? 'Isometrik' : 'Dekat'}</span>
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                tabIndex={-1}
                aria-label={cameraPreset === 'isometric' ? 'Ubah ke kamera dekat' : 'Ubah ke kamera isometrik'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  toggleCameraPreset();
                }}
                style={{
                  backgroundColor: 'rgba(255, 249, 235, 0.92)',
                  border: '2px solid #8c542b',
                }}
                className="flex h-11 w-11 items-center justify-center rounded-xl text-[#3b2313] shadow-md transition-transform active:scale-95"
              >
                <Camera className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label={muted ? 'Nyalakan suara' : 'Bisukan suara'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  toggleMute();
                }}
                style={{
                  backgroundColor: 'rgba(255, 249, 235, 0.92)',
                  border: '2px solid #8c542b',
                }}
                className="flex h-11 w-11 items-center justify-center rounded-xl text-[#3b2313] shadow-md transition-transform active:scale-95"
              >
                {muted ? (
                  <VolumeX className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Jeda permainan"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setPhase('paused');
                }}
                style={{
                  backgroundColor: 'rgba(255, 249, 235, 0.92)',
                  border: '2px solid #8c542b',
                }}
                className="flex h-11 w-11 items-center justify-center rounded-xl text-[#3b2313] shadow-md transition-transform active:scale-95"
              >
                <Pause className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Center-top transient interaction dialogue bubble */}
          {bubbleText && (
            <div className="flex justify-center px-4">
              <div
                role="status"
                style={{
                  backgroundColor: 'rgba(255, 250, 238, 0.96)',
                  border: '2px solid #b45309',
                  boxShadow: '0 10px 24px rgba(42, 24, 10, 0.25)',
                }}
                className="max-w-sm rounded-2xl px-4 py-2.5 text-center text-sm font-semibold text-[#3b2313]"
              >
                {bubbleText}
              </div>
            </div>
          )}

          {/* Bottom thumb controls: Virtual Joystick (left) + Action Button (right) */}
          <div className="flex items-end justify-between pb-1 sm:pb-2">
            <VirtualJoystick onChange={handleJoystickChange} externalVec={keyboardStick} />
            <ActionButton nearbyZone={nearbyZone} onAction={triggerPrimaryAction} />
          </div>
        </div>
      )}

      {/* PAUSED MODAL OVERLAY */}
      {phase === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/45 p-5">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu Jeda"
            style={{
              backgroundColor: '#fff9eb',
              border: '2px solid #8c542b',
              boxShadow: '0 20px 44px rgba(24, 16, 8, 0.35)',
            }}
            className="w-full max-w-xs rounded-2xl p-6 text-[#3b2313]"
          >
            <h2 className="font-display text-2xl font-bold">Permainan Dijeda</h2>
            <p className="mt-1 text-sm text-[#6b4426] tabular-nums">
              Total langkah jelajah: {stepCount}
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={startGame}
                style={{ backgroundColor: '#d95d24' }}
                className="font-display flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-base font-bold text-white transition-transform active:scale-98"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>Lanjutkan</span>
              </button>
              <button
                type="button"
                onClick={handleResetPosition}
                style={{ backgroundColor: '#f3e5cc', border: '1px solid #c9a77c' }}
                className="flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-[#3b2313] transition-colors hover:bg-[#ead6b3]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Ulang Posisi Awal</span>
              </button>
              <button
                type="button"
                onClick={() => setPhase('title')}
                style={{ backgroundColor: 'transparent', border: '1px solid #c9a77c' }}
                className="rounded-xl px-4 py-2.5 text-sm font-semibold text-[#6b4426] transition-colors hover:bg-[#f3e5cc]/60"
              >
                Kembali ke Judul
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
