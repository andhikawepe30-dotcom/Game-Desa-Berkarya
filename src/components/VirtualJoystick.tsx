import { useCallback, useEffect, useRef, useState } from 'react';
import type { Vec2 } from '../game/types';

export interface VirtualJoystickProps {
  onChange: (vec: Vec2) => void;
  externalVec?: Vec2;
}

const OUTER_RADIUS = 56;
const KNOB_MAX_TRAVEL = 36;

export function VirtualJoystick({ onChange, externalVec }: VirtualJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const setKnobTransform = useCallback((nx: number, ny: number) => {
    if (!knobRef.current) return;
    // ny > 0 is stick up (screen negative Y)
    const px = nx * KNOB_MAX_TRAVEL;
    const py = -ny * KNOB_MAX_TRAVEL;
    knobRef.current.style.transform = `translate3d(${px}px, ${py}px, 0)`;
  }, []);

  // Reflect keyboard movement on the knob when touch isn't dragging
  useEffect(() => {
    if (isDragging || !externalVec) return;
    setKnobTransform(externalVec.x, externalVec.y);
  }, [externalVec, isDragging, setKnobTransform]);

  const updateFromClientPos = useCallback(
    (clientX: number, clientY: number) => {
      const el = baseRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;

      const dx = clientX - cx;
      const dy = -(clientY - cy); // screen up is +Y
      const dist = Math.hypot(dx, dy);
      const clampedDist = Math.min(dist, OUTER_RADIUS);
      const scale = dist > 0.001 ? clampedDist / OUTER_RADIUS / dist : 0;

      const nx = dx * scale;
      const ny = dy * scale;

      setKnobTransform(nx, ny);
      onChange({ x: nx, y: ny });
    },
    [onChange, setKnobTransform],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (activePointerId.current !== null) return;
    activePointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    updateFromClientPos(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== activePointerId.current) return;
    e.stopPropagation();
    updateFromClientPos(e.clientX, e.clientY);
  };

  const releaseStick = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== activePointerId.current) return;
    e.stopPropagation();
    activePointerId.current = null;
    setIsDragging(false);
    setKnobTransform(0, 0);
    onChange({ x: 0, y: 0 });
  };

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label="Joystick gerak karakter"
      data-testid="virtual-joystick"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={releaseStick}
      onPointerCancel={releaseStick}
      style={{
        touchAction: 'none',
        backgroundColor: isDragging ? 'rgba(54, 34, 16, 0.38)' : 'rgba(54, 34, 16, 0.24)',
        border: '2.5px solid rgba(255, 249, 235, 0.85)',
        boxShadow: '0 8px 24px rgba(28, 36, 20, 0.28)',
      }}
      className="pointer-events-auto relative flex h-28 w-28 sm:h-32 sm:w-32 items-center justify-center rounded-full select-none transition-colors"
    >
      {/* Cardinal subtle direction ticks */}
      <span className="pointer-events-none absolute top-2.5 h-1.5 w-1.5 rounded-full bg-white/60" />
      <span className="pointer-events-none absolute bottom-2.5 h-1.5 w-1.5 rounded-full bg-white/60" />
      <span className="pointer-events-none absolute left-2.5 h-1.5 w-1.5 rounded-full bg-white/60" />
      <span className="pointer-events-none absolute right-2.5 h-1.5 w-1.5 rounded-full bg-white/60" />

      {/* Inner tactile thumb knob */}
      <div
        ref={knobRef}
        style={{
          backgroundColor: isDragging ? '#f97316' : '#fff8eb',
          border: '3px solid #7c2d12',
          boxShadow: '0 6px 14px rgba(67, 20, 7, 0.35)',
        }}
        className="pointer-events-none h-12 w-12 sm:h-14 sm:w-14 rounded-full transition-colors duration-100"
      />
    </div>
  );
}
