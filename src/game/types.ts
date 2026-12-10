export type GamePhase = 'title' | 'playing' | 'paused';

export interface Vec2 {
  x: number;
  y: number;
}

export interface CircleCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface BoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface InteractableZone {
  id: 'rumah' | 'warung' | 'kentongan';
  label: string;
  actionLabel: string;
  x: number;
  z: number;
  radius: number;
  messages: string[];
}

export interface CharacterState {
  x: number;
  y: number;
  z: number;
  vy: number;
  yaw: number;
  speed: number;
  isGrounded: boolean;
  gaitPhase: number;
  idleTime: number;
  squashY: number;
  squashVelocity: number;
  jumpBufferedTimer: number;
}

export interface CharacterPose {
  squashX: number;
  squashY: number;
  squashZ: number;
  bodyBobY: number;
  bodyTiltX: number;
  bodyTiltZ: number;
  headBobY: number;
  headNodX: number;
  leftArmX: number;
  rightArmX: number;
  leftArmZ: number;
  rightArmZ: number;
  leftLegX: number;
  rightLegX: number;
  shadowScale: number;
  shadowOpacity: number;
}

export interface VillageHudSnapshot {
  phase: GamePhase;
  nearbyZone: InteractableZone | null;
  activeBubble: string | null;
  stepCount: number;
  isMoving: boolean;
}
