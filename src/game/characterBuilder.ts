import * as THREE from 'three';
import { createContactShadowTexture } from './textures';
import type { CharacterPose } from './types';

export interface VillagerRig {
  root: THREE.Group;
  squashGroup: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftArmGroup: THREE.Group;
  rightArmGroup: THREE.Group;
  leftLegGroup: THREE.Group;
  rightLegGroup: THREE.Group;
  contactShadow: THREE.Mesh;
  applyPose: (pose: CharacterPose) => void;
  dispose: () => void;
}

/**
 * Builds a bouncy low-poly Indonesian villager character with articulated
 * separate groups: head, torso, leftArm, rightArm, leftLeg, rightLeg,
 * all nested inside squashGroup pivoted at ground level (y = 0).
 */
export function buildVillagerCharacter(enableShadows: boolean): VillagerRig {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const shadowTex = createContactShadowTexture();

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Materials with calibrated roughness contrast
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xebb184, roughness: 0.72, metalness: 0.0 }),
  );
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x261c17, roughness: 0.85, metalness: 0.0 }),
  );
  const shirtMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe66a3c, roughness: 0.78, metalness: 0.0 }),
  );
  const collarMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfbe5c8, roughness: 0.75, metalness: 0.0 }),
  );
  const pantsMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2f4858, roughness: 0.82, metalness: 0.0 }),
  );
  const sandalMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e88e5, roughness: 0.52, metalness: 0.05 }),
  );
  const capingMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd9b36c, roughness: 0.76, metalness: 0.0, flatShading: true }),
  );
  const eyeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1b1715, roughness: 0.25, metalness: 0.1 }),
  );
  const cheekMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe87b6b, roughness: 0.8 }),
  );

  const root = new THREE.Group();

  // Contact shadow disc grounded just above ground/paving
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );
  const shadowGeo = trackGeo(new THREE.CircleGeometry(0.56, 20));
  shadowGeo.rotateX(-Math.PI / 2);
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.06;
  root.add(contactShadow);

  // Squash-and-stretch group pivoted at foot contact (y = 0)
  const squashGroup = new THREE.Group();
  root.add(squashGroup);

  // Body pivot for walk bounce & lean
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.62; // hip height
  squashGroup.add(bodyPivot);

  // --- TORSO GROUP ---
  const torsoGroup = new THREE.Group();
  bodyPivot.add(torsoGroup);

  const torsoMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.54, 0.58, 0.34)), shirtMat);
  torsoMesh.position.y = 0.29;
  torsoGroup.add(torsoMesh);

  // Batik sash / shirt trim
  const sash = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.11, 0.36)), collarMat);
  sash.position.y = 0.07;
  torsoGroup.add(sash);

  // Shirt collar
  const collar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.08, 0.28)), collarMat);
  collar.position.y = 0.59;
  torsoGroup.add(collar);

  // Small woven sling bag on back/hip for village charm
  const bag = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.28, 0.14)), capingMat);
  bag.position.set(0, 0.28, -0.22);
  torsoGroup.add(bag);

  // --- HEAD GROUP ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.64, 0);
  bodyPivot.add(headGroup);

  const headBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.48, 0.48)), skinMat);
  headBox.position.y = 0.24;
  headGroup.add(headBox);

  // Hair cap (tucked cleanly beneath the woven caping hat)
  const hairTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.47, 0.11, 0.45)), hairMat);
  hairTop.position.set(0, 0.45, -0.01);
  const hairBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.53, 0.25, 0.14)), hairMat);
  hairBack.position.set(0, 0.28, -0.21);
  headGroup.add(hairTop, hairBack);

  // Traditional woven caping hat tilted jauntily above hair
  const caping = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.49, 0.26, 8)), capingMat);
  caping.position.set(0, 0.62, -0.02);
  caping.rotation.x = -0.08;
  const hatBand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.27, 0.05, 8)), shirtMat);
  hatBand.position.set(0, 0.52, -0.02);
  hatBand.rotation.x = -0.08;
  headGroup.add(caping, hatBand);

  // Eyes (+Z is character forward face)
  const eyeGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.09, 0.04));
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.11, 0.24, 0.24);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.11, 0.24, 0.24);
  headGroup.add(leftEye, rightEye);

  // Warm cheeks
  const cheekGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.05, 0.03));
  const leftCheek = new THREE.Mesh(cheekGeo, cheekMat);
  leftCheek.position.set(-0.17, 0.16, 0.24);
  const rightCheek = new THREE.Mesh(cheekGeo, cheekMat);
  rightCheek.position.set(0.17, 0.16, 0.24);
  headGroup.add(leftCheek, rightCheek);

  // --- ARMS (pivoted at shoulder) ---
  const createArm = (side: -1 | 1): THREE.Group => {
    const armGroup = new THREE.Group();
    armGroup.position.set(side * 0.36, 0.52, 0);

    const sleeve = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.17, 0.22, 0.18)), shirtMat);
    sleeve.position.y = -0.08;
    const forearm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.26, 0.15)), skinMat);
    forearm.position.y = -0.3;
    armGroup.add(sleeve, forearm);
    return armGroup;
  };

  const leftArmGroup = createArm(-1);
  const rightArmGroup = createArm(1);
  bodyPivot.add(leftArmGroup, rightArmGroup);

  // --- LEGS (pivoted at hip) ---
  const createLeg = (side: -1 | 1): THREE.Group => {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * 0.15, 0.02, 0);

    const shorts = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.21, 0.28, 0.24)), pantsMat);
    shorts.position.y = -0.14;
    const shin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.15, 0.26, 0.17)), skinMat);
    shin.position.y = -0.4;
    const sandal = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.08, 0.27)), sandalMat);
    sandal.position.set(0, -0.56, 0.04);
    legGroup.add(shorts, shin, sandal);
    return legGroup;
  };

  const leftLegGroup = createLeg(-1);
  const rightLegGroup = createLeg(1);
  bodyPivot.add(leftLegGroup, rightLegGroup);

  if (enableShadows) {
    squashGroup.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }

  const applyPose = (pose: CharacterPose) => {
    squashGroup.scale.set(pose.squashX, pose.squashY, pose.squashZ);
    bodyPivot.position.y = 0.62 + pose.bodyBobY;
    bodyPivot.rotation.x = pose.bodyTiltX;
    bodyPivot.rotation.z = pose.bodyTiltZ;

    headGroup.position.y = 0.64 + pose.headBobY;
    headGroup.rotation.x = pose.headNodX;

    leftArmGroup.rotation.x = pose.leftArmX;
    rightArmGroup.rotation.x = pose.rightArmX;
    leftArmGroup.rotation.z = pose.leftArmZ;
    rightArmGroup.rotation.z = pose.rightArmZ;

    leftLegGroup.rotation.x = pose.leftLegX;
    rightLegGroup.rotation.x = pose.rightLegX;

    contactShadow.scale.setScalar(pose.shadowScale);
    shadowMat.opacity = pose.shadowOpacity;
  };

  return {
    root,
    squashGroup,
    bodyPivot,
    headGroup,
    leftArmGroup,
    rightArmGroup,
    leftLegGroup,
    rightLegGroup,
    contactShadow,
    applyPose,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      shadowTex.dispose();
    },
  };
}
