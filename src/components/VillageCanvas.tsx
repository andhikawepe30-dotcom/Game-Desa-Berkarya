import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { villageAudio } from '../game/audio';
import { buildVillagerCharacter } from '../game/characterBuilder';
import type { GamePhase, InteractableZone, Vec2 } from '../game/types';
import {
  computeCharacterPose,
  createInitialCharacterState,
  dampValue,
  DEFAULT_CAMERA_YAW,
  findNearbyInteractable,
  INTERACTABLE_ZONES,
  stepCharacterSimulation,
} from '../game/villageLogic';
import { buildVillageWorld } from '../game/worldBuilder';

export type CameraPreset = 'isometric' | 'chase';

export interface VillageCanvasProps {
  phase: GamePhase;
  stickRef: React.MutableRefObject<Vec2>;
  jumpRequestRef: React.MutableRefObject<boolean>;
  resetRequestRef: React.MutableRefObject<boolean>;
  cameraPreset: CameraPreset;
  onNearbyZoneChange: (zone: InteractableZone | null) => void;
  onStepIncrement: () => void;
  onContextLossChange: (lost: boolean) => void;
}

// Pre-allocated scratch math objects (Zero GC inside render loop)
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _dummy = new THREE.Object3D();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function VillageCanvas({
  phase,
  stickRef,
  jumpRequestRef,
  resetRequestRef,
  cameraPreset,
  onNearbyZoneChange,
  onStepIncrement,
  onContextLossChange,
}: VillageCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef<GamePhase>(phase);
  const presetRef = useRef<CameraPreset>(cameraPreset);
  const nearbyCallbackRef = useRef(onNearbyZoneChange);
  const stepCallbackRef = useRef(onStepIncrement);
  const contextCallbackRef = useRef(onContextLossChange);

  phaseRef.current = phase;
  presetRef.current = cameraPreset;
  nearbyCallbackRef.current = onNearbyZoneChange;
  stepCallbackRef.current = onStepIncrement;
  contextCallbackRef.current = onContextLossChange;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.setAttribute('data-testid', 'village-canvas');

    container.appendChild(renderer.domElement);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height, false);

    const scene = new THREE.Scene();
    const skyColor = new THREE.Color(0xcceaff);
    scene.background = skyColor;
    scene.fog = new THREE.Fog(0xd8efff, 26, 72);

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 140);

    // Procedural Studio Environment Reflections (required for realistic PBR metals/glass)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Warm/cool Indonesian golden-hour lighting rig (1 shadow caster)
    const hemiLight = new THREE.HemisphereLight(0xa3dcff, 0x739c4c, 0.9);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff0c8, 2.05);
    sunLight.position.set(16, 22, 14);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.near = 2;
      sunLight.shadow.camera.far = 65;
      const d = 18;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.02;
    }
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xffd49e, 0.5);
    rimLight.position.set(-14, 10, -14);
    scene.add(rimLight);

    // Build Village World & Articulated Villager
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const world = buildVillageWorld(maxAnisotropy, !isSoftwareGl);
    scene.add(world.group);

    const villager = buildVillagerCharacter(!isSoftwareGl);
    scene.add(villager.root);

    // Subtle ground interaction zone rings
    const zoneRingGeo = new THREE.RingGeometry(0.65, 0.82, 24);
    zoneRingGeo.rotateX(-Math.PI / 2);
    const zoneRingMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const zoneRings: THREE.Mesh[] = INTERACTABLE_ZONES.map((z) => {
      const m = new THREE.Mesh(zoneRingGeo, zoneRingMat);
      m.position.set(z.x, 0.075, z.z);
      scene.add(m);
      return m;
    });

    // Pooled low-poly dust puff ring buffer (Zero GC)
    const PARTICLE_CAP = 18;
    const puffGeo = new THREE.DodecahedronGeometry(0.14, 0);
    const puffMat = new THREE.MeshStandardMaterial({
      color: 0xf6eedf,
      roughness: 0.95,
      transparent: true,
      opacity: 0.72,
    });
    const puffInstanced = new THREE.InstancedMesh(puffGeo, puffMat, PARTICLE_CAP);
    puffInstanced.frustumCulled = false;
    scene.add(puffInstanced);

    const particles = Array.from({ length: PARTICLE_CAP }, () => ({
      active: false,
      x: 0,
      y: -10,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.4,
    }));
    let particleCursor = 0;

    const spawnDust = (x: number, y: number, z: number, count: number, spread = 1.4) => {
      for (let i = 0; i < count; i++) {
        const p = particles[particleCursor];
        particleCursor = (particleCursor + 1) % PARTICLE_CAP;
        p.active = true;
        p.x = x + (Math.random() - 0.5) * 0.25;
        p.y = y + 0.08;
        p.z = z + (Math.random() - 0.5) * 0.25;
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.6 + Math.random() * spread;
        p.vx = Math.cos(angle) * speed;
        p.vy = 0.8 + Math.random() * 1.1;
        p.vz = Math.sin(angle) * speed;
        p.life = 0;
        p.maxLife = 0.32 + Math.random() * 0.16;
      }
    };

    // Hide unused particle instances initially
    for (let i = 0; i < PARTICLE_CAP; i++) {
      _dummy.position.set(0, -10, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      puffInstanced.setMatrixAt(i, _dummy.matrix);
    }
    puffInstanced.instanceMatrix.needsUpdate = true;

    // Pre-warm shaders on GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Simulation & Camera state
    const charState = createInitialCharacterState();
    let cameraYaw = DEFAULT_CAMERA_YAW;
    let targetCameraYaw = DEFAULT_CAMERA_YAW;
    let cameraPitch = 0.56; // ~32 deg cozy isometric elevation
    let targetCameraPitch = 0.56;
    let cameraDist = 11.8;
    let lastNearbyId: string | null = null;
    let elapsed = 0;

    // Initialize camera immediately to avoid jump on frame 1
    _camTarget.set(charState.x, 0.9, charState.z);
    camera.position.set(
      _camTarget.x + Math.sin(cameraYaw) * Math.cos(cameraPitch) * cameraDist,
      _camTarget.y + Math.sin(cameraPitch) * cameraDist,
      _camTarget.z + Math.cos(cameraYaw) * Math.cos(cameraPitch) * cameraDist,
    );
    camera.lookAt(_camTarget);

    // Viewport camera drag rotation (right-side or canvas drag)
    let dragPointerId: number | null = null;
    let lastDragX = 0;
    let lastDragY = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (phaseRef.current !== 'playing') return;
      if (dragPointerId !== null) return;
      dragPointerId = e.pointerId;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerId !== dragPointerId) return;
      const dx = e.clientX - lastDragX;
      const dy = e.clientY - lastDragY;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
      targetCameraYaw -= dx * 0.0065;
      targetCameraPitch = THREE.MathUtils.clamp(targetCameraPitch + dy * 0.004, 0.28, 0.92);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId === dragPointerId) {
        dragPointerId = null;
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    // WebGL context loss safety
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextCallbackRef.current(true);
    };
    const handleContextRestored = () => {
      contextCallbackRef.current(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // ResizeObserver for mobile portrait/landscape & desktop resizing
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      // Slightly pull back FOV/distance in narrow portrait mode so house & warung frame cleanly
      camera.fov = w < h ? 52 : 44;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    handleResize();
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Render loop with software-WebGL afterDraw pacing
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      const currentPhase = phaseRef.current;

      if (resetRequestRef.current) {
        resetRequestRef.current = false;
        const fresh = createInitialCharacterState();
        Object.assign(charState, fresh);
        targetCameraYaw = DEFAULT_CAMERA_YAW;
        targetCameraPitch = 0.56;
      }

      if (currentPhase !== 'paused') {
        elapsed += dt;

        // Ambient gentle foliage sway
        for (let i = 0; i < world.swayTrees.length; i++) {
          const canopy = world.swayTrees[i];
          canopy.rotation.z = Math.sin(elapsed * 1.4 + i * 0.9) * 0.028;
          canopy.rotation.x = Math.cos(elapsed * 1.1 + i * 1.3) * 0.018;
        }

        // Gentle breathing ring pulse on interactable markers
        const ringPulse = 0.92 + Math.sin(elapsed * 3.0) * 0.1;
        for (let i = 0; i < zoneRings.length; i++) {
          zoneRings[i].scale.setScalar(ringPulse);
        }

        if (currentPhase === 'title') {
          // Live World Camera Tour around village plaza
          charState.idleTime += dt;
          const pose = computeCharacterPose(charState);
          villager.root.position.set(charState.x, charState.y, charState.z);
          villager.root.rotation.y = charState.yaw;
          villager.applyPose(pose);

          const tourYaw = DEFAULT_CAMERA_YAW + Math.sin(elapsed * 0.25) * 0.55;
          const tourDist = camera.aspect < 1 ? 14.5 : 12.2;
          _camTarget.set(0, 1.3, -2.5);
          _camDesired.set(
            _camTarget.x + Math.sin(tourYaw) * tourDist * 0.85,
            5.6,
            _camTarget.z + Math.cos(tourYaw) * tourDist * 0.85,
          );
          camera.position.x = dampValue(camera.position.x, _camDesired.x, 4, dt);
          camera.position.y = dampValue(camera.position.y, _camDesired.y, 4, dt);
          camera.position.z = dampValue(camera.position.z, _camDesired.z, 4, dt);
          camera.lookAt(_camTarget);
        } else {
          // Playing simulation
          const jumpPressed = jumpRequestRef.current;
          jumpRequestRef.current = false;

          const stepRes = stepCharacterSimulation(
            charState,
            {
              stickX: stickRef.current.x,
              stickY: stickRef.current.y,
              cameraYaw,
              jumpPressed,
            },
            dt,
          );

          if (stepRes.justJumped) {
            villageAudio.playJump();
            spawnDust(charState.x, 0, charState.z, 5, 1.2);
          }
          if (stepRes.justLanded) {
            villageAudio.playLand();
            spawnDust(charState.x, 0, charState.z, 7, 1.7);
          }
          if (stepRes.footstepPulse) {
            const onPaving =
              Math.abs(charState.x) < 1.8 || (Math.abs(charState.z + 3.5) < 1.7 && Math.abs(charState.x) < 5.5);
            villageAudio.playFootstep(onPaving);
            spawnDust(charState.x, 0, charState.z, 2, 0.8);
            stepCallbackRef.current();
          }

          const pose = computeCharacterPose(charState);
          villager.root.position.set(charState.x, charState.y, charState.z);
          villager.root.rotation.y = charState.yaw;
          villager.applyPose(pose);

          // Nearby zone detection (only fires callback on change)
          const nearby = findNearbyInteractable(charState.x, charState.z);
          const nextNearbyId = nearby?.id ?? null;
          if (nextNearbyId !== lastNearbyId) {
            lastNearbyId = nextNearbyId;
            nearbyCallbackRef.current(nearby);
          }

          // Smooth camera orbit + preset follow with exponential damping
          const desiredDistBase = presetRef.current === 'isometric' ? 12.2 : 7.8;
          const aspectBoost = camera.aspect < 0.8 ? 3.8 : camera.aspect < 1 ? 2.2 : 0;
          const targetPitchPreset = presetRef.current === 'isometric' ? 0.58 : 0.36;

          cameraYaw = dampValue(cameraYaw, targetCameraYaw, 10, dt);
          cameraPitch = dampValue(
            cameraPitch,
            dragPointerId !== null ? targetCameraPitch : dampValue(targetCameraPitch, targetPitchPreset, 2.5, dt),
            8,
            dt,
          );
          if (dragPointerId === null) {
            targetCameraPitch = dampValue(targetCameraPitch, targetPitchPreset, 2.5, dt);
          }
          cameraDist = dampValue(cameraDist, desiredDistBase + aspectBoost, 6, dt);

          _camTarget.set(charState.x, 0.95 + charState.y * 0.35, charState.z);
          const horizDist = Math.cos(cameraPitch) * cameraDist;
          _camDesired.set(
            _camTarget.x + Math.sin(cameraYaw) * horizDist,
            _camTarget.y + Math.sin(cameraPitch) * cameraDist,
            _camTarget.z + Math.cos(cameraYaw) * horizDist,
          );

          camera.position.x = dampValue(camera.position.x, _camDesired.x, 9, dt);
          camera.position.y = dampValue(camera.position.y, _camDesired.y, 9, dt);
          camera.position.z = dampValue(camera.position.z, _camDesired.z, 9, dt);
          camera.lookAt(_camTarget);
        }

        // Update pooled dust puffs
        let anyParticleMoved = false;
        for (let i = 0; i < PARTICLE_CAP; i++) {
          const p = particles[i];
          if (!p.active) continue;
          anyParticleMoved = true;
          p.life += dt;
          if (p.life >= p.maxLife) {
            p.active = false;
            _dummy.position.set(0, -10, 0);
            _dummy.scale.setScalar(0.001);
          } else {
            const t = p.life / p.maxLife;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.z += p.vz * dt;
            p.vy -= 2.4 * dt;
            const sc = (1 - t) * 1.1;
            _dummy.position.set(p.x, Math.max(0.05, p.y), p.z);
            _dummy.rotation.set(t * 2, t * 3, 0);
            _dummy.scale.setScalar(Math.max(0.01, sc));
          }
          _dummy.updateMatrix();
          puffInstanced.setMatrixAt(i, _dummy.matrix);
        }
        if (anyParticleMoved) {
          puffInstanced.instanceMatrix.needsUpdate = true;
        }
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      world.dispose();
      villager.dispose();
      zoneRingGeo.dispose();
      zoneRingMat.dispose();
      puffGeo.dispose();
      puffMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [jumpRequestRef, resetRequestRef, stickRef]);

  return <div ref={mountRef} className="absolute inset-0 w-full h-full" />;
}
