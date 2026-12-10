import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCharacterPose,
  computeWorldMoveDirection,
  createInitialCharacterState,
  findNearbyInteractable,
  normalizeStickInput,
  resolveWorldCollisions,
  stepCharacterSimulation,
  VILLAGE_BOUNDS_RADIUS,
} from './villageLogic';

test('normalizeStickInput respects deadzone and clamps magnitude to 1', () => {
  assert.deepEqual(normalizeStickInput(0.05, 0.05), { x: 0, y: 0 });
  const maxPush = normalizeStickInput(3, 4);
  const mag = Math.hypot(maxPush.x, maxPush.y);
  assert.ok(Math.abs(mag - 1) < 1e-6);
  assert.ok(maxPush.x > 0 && maxPush.y > 0);
});

test('computeWorldMoveDirection maps screen-up to -Z when cameraYaw is 0', () => {
  const forward = computeWorldMoveDirection(0, 1, 0);
  assert.ok(Math.abs(forward.dirX) < 1e-6);
  assert.ok(Math.abs(forward.dirZ - -1) < 1e-6);

  const right = computeWorldMoveDirection(1, 0, 0);
  assert.ok(Math.abs(right.dirX - 1) < 1e-6);
  assert.ok(Math.abs(right.dirZ) < 1e-6);
});

test('resolveWorldCollisions prevents walking inside Rumah Warga and stays within bounds', () => {
  const insideHouse = resolveWorldCollisions(-6.5, -4.5);
  // Should be pushed outside the house collider box
  assert.ok(
    insideHouse.x <= -9.3 ||
      insideHouse.x >= -3.7 ||
      insideHouse.z <= -7.1 ||
      insideHouse.z >= -1.7,
  );

  const outOfBounds = resolveWorldCollisions(100, 100);
  assert.ok(Math.hypot(outOfBounds.x, outOfBounds.z) <= VILLAGE_BOUNDS_RADIUS + 1e-4);
});

test('stepCharacterSimulation drives running speed, opposite arm-leg swing, and squash-stretch', () => {
  const state = createInitialCharacterState();

  // Idle pose stays near neutral squash
  stepCharacterSimulation(state, { stickX: 0, stickY: 0, cameraYaw: 0, jumpPressed: false }, 0.016);
  const idlePose = computeCharacterPose(state);
  assert.ok(idlePose.squashY > 0.95 && idlePose.squashY < 1.05);

  // Run forward for several frames
  for (let i = 0; i < 20; i++) {
    stepCharacterSimulation(state, { stickX: 0, stickY: 1, cameraYaw: 0, jumpPressed: false }, 0.02);
  }
  assert.ok(state.speed > 2.0);
  const runPose = computeCharacterPose(state);
  // Arms and legs swing in opposite directions
  assert.ok(Math.sign(runPose.leftLegX) !== Math.sign(runPose.rightLegX) || Math.abs(runPose.leftLegX) < 0.05);
  assert.ok(Math.sign(runPose.leftArmX) === -Math.sign(runPose.leftLegX) || Math.abs(runPose.leftArmX) < 0.05);
  // Volume-preserving squash-and-stretch invariant: squashX * squashX * squashY ~= 1
  const volume = runPose.squashX * runPose.squashX * runPose.squashY;
  assert.ok(Math.abs(volume - 1) < 0.08);
});

test('jump triggers takeoff stretch, airborne arc, and landing squash', () => {
  const state = createInitialCharacterState();
  const jumpRes = stepCharacterSimulation(
    state,
    { stickX: 0, stickY: 0, cameraYaw: 0, jumpPressed: true },
    0.016,
  );
  assert.equal(jumpRes.justJumped, true);
  assert.equal(state.isGrounded, false);
  assert.ok(state.squashY > 1.1);

  let landed = false;
  for (let i = 0; i < 120; i++) {
    const res = stepCharacterSimulation(
      state,
      { stickX: 0, stickY: 0, cameraYaw: 0, jumpPressed: false },
      0.016,
    );
    if (res.justLanded) {
      landed = true;
      break;
    }
  }
  assert.equal(landed, true);
  assert.equal(state.isGrounded, true);
  assert.ok(state.squashY < 0.9);
});

test('findNearbyInteractable detects Warung and Rumah when player approaches', () => {
  assert.equal(findNearbyInteractable(0, 3.4), null);
  const nearWarung = findNearbyInteractable(3.0, -3.0);
  assert.equal(nearWarung?.id, 'warung');
  const nearRumah = findNearbyInteractable(-2.8, -3.5);
  assert.equal(nearRumah?.id, 'rumah');
});
