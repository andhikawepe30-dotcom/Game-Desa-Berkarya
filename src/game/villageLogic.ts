import type {
  BoxCollider,
  CharacterPose,
  CharacterState,
  CircleCollider,
  InteractableZone,
  Vec2,
} from './types';

export const VILLAGE_BOUNDS_RADIUS = 23.5;
export const PLAYER_RADIUS = 0.45;
export const MAX_MOVE_SPEED = 5.4;
export const JUMP_IMPULSE = 7.4;
export const GRAVITY = 22.0;
export const DEFAULT_CAMERA_YAW = 0.42;

export const VILLAGE_BOX_COLLIDERS: BoxCollider[] = [
  // Rumah Warga traditional house body + porch
  { id: 'rumah_warga', minX: -9.3, maxX: -3.7, minZ: -7.1, maxZ: -1.7 },
  // Warung kecil main stall + counter
  { id: 'warung_kecil', minX: 4.3, maxX: 8.7, minZ: -5.5, maxZ: -1.6 },
  // Warung wooden dining bench
  { id: 'warung_bangku', minX: 3.1, maxX: 4.0, minZ: -4.4, maxZ: -2.4 },
  // Pos Kentongan / Gazebo landmark
  { id: 'pos_kentongan', minX: -1.2, maxX: 1.4, minZ: -11.4, maxZ: -9.0 },
];

export const VILLAGE_CIRCLE_COLLIDERS: CircleCollider[] = [
  { id: 'tree_1', x: -11.5, z: 3.5, radius: 0.75 },
  { id: 'tree_2', x: -12.0, z: -9.5, radius: 0.85 },
  { id: 'tree_3', x: 11.2, z: 2.8, radius: 0.75 },
  { id: 'tree_4', x: 11.8, z: -8.6, radius: 0.85 },
  { id: 'tree_5', x: -4.8, z: 10.6, radius: 0.75 },
  { id: 'tree_6', x: 6.4, z: 10.2, radius: 0.75 },
  { id: 'tree_7', x: -5.8, z: -14.2, radius: 0.85 },
  { id: 'tree_8', x: 6.8, z: -13.8, radius: 0.85 },
  { id: 'pot_rumah', x: -3.2, z: -1.3, radius: 0.45 },
  { id: 'galon_warung', x: 4.1, z: -1.3, radius: 0.42 },
];

export const INTERACTABLE_ZONES: InteractableZone[] = [
  {
    id: 'warung',
    label: 'Warung Mbak Sari',
    actionLabel: 'Jajan Warung',
    x: 3.0,
    z: -3.2,
    radius: 2.5,
    messages: [
      'Es teh manis & gorengan hangat baru matang!',
      'Mbak Sari: "Silakan pilih kerupuk di toples, Mas!"',
      'Kopi tubruk kampung, wanginya bikin betah.',
    ],
  },
  {
    id: 'rumah',
    label: 'Rumah Pak RT',
    actionLabel: 'Ketuk Pintu',
    x: -2.8,
    z: -3.8,
    radius: 2.5,
    messages: [
      'Tok tok! Teras rumah bersih dan sejuk angin sore.',
      'Pak RT: "Kerja bakti hari Minggu ya, jangan lupa!"',
      'Aroma melati dari halaman rumah terasa menenangkan.',
    ],
  },
  {
    id: 'kentongan',
    label: 'Pos Kamling',
    actionLabel: 'Bunyikan Kentongan',
    x: 0.1,
    z: -7.9,
    radius: 2.3,
    messages: [
      'Tong! Tong! Tong! Suara kentongan bambu menggema di desa.',
      'Suasana Kampung Sebelah aman tenteram dan rukun.',
    ],
  },
];

export function createInitialCharacterState(): CharacterState {
  return {
    x: 0,
    y: 0,
    z: 3.4,
    vy: 0,
    yaw: Math.PI, // Facing north (-Z) toward the open village plaza & Pos Kamling
    speed: 0,
    isGrounded: true,
    gaitPhase: 0,
    idleTime: 0,
    squashY: 1,
    squashVelocity: 0,
    jumpBufferedTimer: 0,
  };
}

/**
 * Normalizes raw virtual joystick or keyboard input with deadzone and radial clamp.
 * rawY > 0 means pushing stick UP (forward on screen).
 */
export function normalizeStickInput(rawX: number, rawY: number, deadzone = 0.12): Vec2 {
  const mag = Math.hypot(rawX, rawY);
  if (mag <= deadzone || !Number.isFinite(mag)) {
    return { x: 0, y: 0 };
  }
  const clampedMag = Math.min(1, (mag - deadzone) / (1 - deadzone));
  return {
    x: (rawX / mag) * clampedMag,
    y: (rawY / mag) * clampedMag,
  };
}

/**
 * Converts screen-relative 2D input into world XZ direction using cameraYaw.
 * At cameraYaw = 0, camera sits on +Z looking toward -Z:
 *   stick right (+x) -> +X world
 *   stick up (+y)    -> -Z world
 */
export function computeWorldMoveDirection(
  stickX: number,
  stickY: number,
  cameraYaw: number,
): { dirX: number; dirZ: number; magnitude: number } {
  const mag = Math.min(1, Math.hypot(stickX, stickY));
  if (mag < 1e-4) {
    return { dirX: 0, dirZ: 0, magnitude: 0 };
  }
  const cos = Math.cos(cameraYaw);
  const sin = Math.sin(cameraYaw);
  // Forward vector of camera on XZ plane is (-sin(yaw), -cos(yaw))
  // Right vector of camera on XZ plane is (cos(yaw), -sin(yaw))
  const worldX = stickX * cos - stickY * sin;
  const worldZ = -stickX * sin - stickY * cos;
  const len = Math.hypot(worldX, worldZ) || 1;
  return {
    dirX: worldX / len,
    dirZ: worldZ / len,
    magnitude: mag,
  };
}

export function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

export function dampValue(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/**
 * Resolves 2D circle vs AABB, circle vs circle, and outer village radius bounds.
 */
export function resolveWorldCollisions(
  x: number,
  z: number,
  playerRadius = PLAYER_RADIUS,
  boxes: BoxCollider[] = VILLAGE_BOX_COLLIDERS,
  circles: CircleCollider[] = VILLAGE_CIRCLE_COLLIDERS,
  boundsRadius = VILLAGE_BOUNDS_RADIUS,
): { x: number; z: number } {
  let px = x;
  let pz = z;

  for (let pass = 0; pass < 2; pass++) {
    for (const box of boxes) {
      const closestX = Math.max(box.minX, Math.min(px, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(pz, box.maxZ));
      const dx = px - closestX;
      const dz = pz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < playerRadius * playerRadius) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = playerRadius - dist;
          px += (dx / dist) * push;
          pz += (dz / dist) * push;
        } else {
          // Inside box fallback: push out along nearest edge
          const penLeft = Math.abs(px - box.minX);
          const penRight = Math.abs(box.maxX - px);
          const penTop = Math.abs(pz - box.minZ);
          const penBottom = Math.abs(box.maxZ - pz);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) px = box.minX - playerRadius;
          else if (minPen === penRight) px = box.maxX + playerRadius;
          else if (minPen === penTop) pz = box.minZ - playerRadius;
          else pz = box.maxZ + playerRadius;
        }
      }
    }

    for (const c of circles) {
      const dx = px - c.x;
      const dz = pz - c.z;
      const minDist = playerRadius + c.radius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq) || 0.001;
        const push = minDist - dist;
        px += (dx / dist) * push;
        pz += (dz / dist) * push;
      }
    }

    const distFromOrigin = Math.hypot(px, pz);
    if (distFromOrigin > boundsRadius) {
      const scale = boundsRadius / distFromOrigin;
      px *= scale;
      pz *= scale;
    }
  }

  return { x: px, z: pz };
}

export function findNearbyInteractable(
  x: number,
  z: number,
  zones: InteractableZone[] = INTERACTABLE_ZONES,
): InteractableZone | null {
  let closest: InteractableZone | null = null;
  let closestDist = Infinity;

  for (const zone of zones) {
    const dist = Math.hypot(x - zone.x, z - zone.z);
    if (dist <= zone.radius && dist < closestDist) {
      closestDist = dist;
      closest = zone;
    }
  }
  return closest;
}

export interface StepInput {
  stickX: number;
  stickY: number;
  cameraYaw: number;
  jumpPressed: boolean;
}

export interface StepResult {
  justLanded: boolean;
  justJumped: boolean;
  footstepPulse: boolean;
}

/**
 * Advances character physics, rotation, bouncy gait phase, and squash-and-stretch spring.
 */
export function stepCharacterSimulation(
  state: CharacterState,
  input: StepInput,
  dt: number,
): StepResult {
  const safeDt = Math.min(Math.max(dt, 0), 0.05);
  const stick = normalizeStickInput(input.stickX, input.stickY);
  const move = computeWorldMoveDirection(stick.x, stick.y, input.cameraYaw);

  const targetSpeed = move.magnitude * MAX_MOVE_SPEED;
  state.speed = dampValue(state.speed, targetSpeed, move.magnitude > 0.05 ? 14 : 11, safeDt);

  if (move.magnitude > 0.05) {
    const targetYaw = Math.atan2(move.dirX, move.dirZ);
    const diff = shortestAngleDiff(state.yaw, targetYaw);
    state.yaw += diff * (1 - Math.exp(-13 * safeDt));
  }

  // Move horizontally
  const vx = move.magnitude > 0.01 ? move.dirX * state.speed : Math.sin(state.yaw) * state.speed;
  const vz = move.magnitude > 0.01 ? move.dirZ * state.speed : Math.cos(state.yaw) * state.speed;

  const nextX = state.x + vx * safeDt;
  const nextZ = state.z + vz * safeDt;
  const resolved = resolveWorldCollisions(nextX, nextZ);
  state.x = resolved.x;
  state.z = resolved.z;

  // Input buffer for jump
  if (input.jumpPressed) {
    state.jumpBufferedTimer = 0.14;
  } else if (state.jumpBufferedTimer > 0) {
    state.jumpBufferedTimer = Math.max(0, state.jumpBufferedTimer - safeDt);
  }

  let justJumped = false;
  let justLanded = false;

  if (state.isGrounded && state.jumpBufferedTimer > 0) {
    state.vy = JUMP_IMPULSE;
    state.isGrounded = false;
    state.jumpBufferedTimer = 0;
    state.squashY = 1.24;
    state.squashVelocity = 1.2;
    justJumped = true;
  }

  if (!state.isGrounded) {
    state.vy -= GRAVITY * safeDt;
    state.y += state.vy * safeDt;

    if (state.y <= 0) {
      state.y = 0;
      state.vy = 0;
      state.isGrounded = true;
      state.squashY = 0.74;
      state.squashVelocity = -1.5;
      justLanded = true;
    }
  }

  // Gait phase & footstep event
  let footstepPulse = false;
  const prevHalfCycle = Math.floor(state.gaitPhase / Math.PI);
  if (state.speed > 0.35 && state.isGrounded) {
    state.gaitPhase += state.speed * safeDt * 2.7;
    const nextHalfCycle = Math.floor(state.gaitPhase / Math.PI);
    if (nextHalfCycle > prevHalfCycle) {
      footstepPulse = true;
    }
  } else if (state.isGrounded) {
    state.idleTime += safeDt;
  }

  // Second-order spring damping back toward rest squashY = 1.0
  const stiffness = 170;
  const damping = 15;
  const springForce = (1.0 - state.squashY) * stiffness - state.squashVelocity * damping;
  state.squashVelocity += springForce * safeDt;
  state.squashY = Math.max(0.65, Math.min(1.38, state.squashY + state.squashVelocity * safeDt));

  return { justLanded, justJumped, footstepPulse };
}

/**
 * Computes pure low-poly bouncy animation pose from current character state.
 * Combines idle breathing, synchronized arm-leg swing, and squash-and-stretch.
 */
export function computeCharacterPose(state: CharacterState): CharacterPose {
  const moveFactor = Math.min(1, state.speed / MAX_MOVE_SPEED);
  const idleFactor = 1 - moveFactor;

  // Idle gentle breathing
  const breathWave = Math.sin(state.idleTime * 2.5);
  const idleSquash = 1 + breathWave * 0.022 * idleFactor;
  const idleBodyBob = (0.5 + 0.5 * breathWave) * 0.02 * idleFactor;
  const idleHeadNod = Math.sin(state.idleTime * 1.25) * 0.03 * idleFactor;
  const idleArmRest = 0.08 + Math.sin(state.idleTime * 2.5) * 0.025 * idleFactor;

  // Running bouncy cycle
  const strideSin = Math.sin(state.gaitPhase);
  const strideAbs = Math.abs(strideSin);
  const strideCos = Math.cos(state.gaitPhase);

  const runSwingAmp = 0.85 * moveFactor;
  const legSwing = strideSin * runSwingAmp;
  const armSwing = -strideSin * runSwingAmp * 0.92;

  // Bouncy vertical hop synced to each footstep peak (double frequency of stride)
  const runBounceY = state.isGrounded ? Math.pow(strideAbs, 0.85) * 0.14 * moveFactor : 0;

  // Dynamic squash-and-stretch during run stride:
  // Squashes slightly at foot plant (strideAbs near 0), stretches at mid-air stride (strideAbs near 1)
  const runSquashOffset = (strideAbs - 0.45) * 0.13 * moveFactor * (state.isGrounded ? 1 : 0);

  // Air stretch/tuck
  const airStretch = !state.isGrounded ? Math.min(0.14, Math.abs(state.vy) * 0.015) : 0;

  const finalSquashY = Math.max(
    0.68,
    Math.min(1.36, state.squashY * idleSquash + runSquashOffset + airStretch),
  );
  // Volume-preserving inverse square root on X and Z
  const finalSquashXZ = 1 / Math.sqrt(finalSquashY);

  // Airborne pose adjustments
  const airArmLift = !state.isGrounded ? -0.55 : 0;
  const airLegTuck = !state.isGrounded ? 0.35 : 0;

  const shadowScale = Math.max(0.45, 1 - state.y * 0.22) * (0.95 + finalSquashXZ * 0.05);
  const shadowOpacity = Math.max(0.14, 0.42 - state.y * 0.1);

  return {
    squashX: finalSquashXZ,
    squashY: finalSquashY,
    squashZ: finalSquashXZ,
    bodyBobY: idleBodyBob + runBounceY,
    bodyTiltX: moveFactor * 0.14 + (!state.isGrounded ? -state.vy * 0.015 : 0),
    bodyTiltZ: strideCos * 0.045 * moveFactor,
    headBobY: breathWave * 0.012 * idleFactor + strideAbs * 0.025 * moveFactor,
    headNodX: idleHeadNod - moveFactor * 0.04,
    leftArmX: armSwing + airArmLift,
    rightArmX: -armSwing + airArmLift,
    leftArmZ: idleArmRest + moveFactor * 0.12,
    rightArmZ: -(idleArmRest + moveFactor * 0.12),
    leftLegX: legSwing + airLegTuck,
    rightLegX: -legSwing - airLegTuck * 0.5,
    shadowScale,
    shadowOpacity,
  };
}
