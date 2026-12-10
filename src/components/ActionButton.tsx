import { ArrowUp, Hand } from 'lucide-react';
import { useState } from 'react';
import type { InteractableZone } from '../game/types';

export interface ActionButtonProps {
  nearbyZone: InteractableZone | null;
  onAction: () => void;
}

export function ActionButton({ nearbyZone, onAction }: ActionButtonProps) {
  const [pressed, setPressed] = useState(false);

  const label = nearbyZone ? nearbyZone.actionLabel : 'Lompat';
  const isContext = Boolean(nearbyZone);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setPressed(true);
    onAction();
    e.currentTarget.blur();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setPressed(false);
  };

  return (
    <button
      type="button"
      data-testid="action-button"
      aria-label={label}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onAction();
        }
      }}
      style={{
        touchAction: 'none',
        backgroundColor: isContext ? '#d97706' : '#ea580c',
        border: '3px solid #fff7ed',
        boxShadow: pressed
          ? '0 2px 8px rgba(67, 20, 7, 0.45)'
          : '0 8px 20px rgba(67, 20, 7, 0.38)',
        transform: pressed ? 'scale(0.92)' : 'scale(1)',
      }}
      className="pointer-events-auto flex h-20 w-20 sm:h-24 sm:w-24 flex-col items-center justify-center gap-1 rounded-full text-white transition-transform duration-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300"
    >
      {isContext ? (
        <Hand className="h-7 w-7 sm:h-8 sm:w-8 stroke-[2.4]" aria-hidden="true" />
      ) : (
        <ArrowUp className="h-7 w-7 sm:h-8 sm:w-8 stroke-[2.6]" aria-hidden="true" />
      )}
      <span className="font-display text-xs sm:text-sm font-bold leading-none tracking-tight whitespace-nowrap max-w-[74px] truncate">
        {label}
      </span>
    </button>
  );
}
