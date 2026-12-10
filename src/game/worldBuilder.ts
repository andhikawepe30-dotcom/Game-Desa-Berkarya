import * as THREE from 'three';
import {
  createAwningTexture,
  createClayTileTexture,
  createGrassTexture,
  createPavingBlockTexture,
  createWoodTexture,
} from './textures';

export interface VillageWorld {
  group: THREE.Group;
  swayTrees: THREE.Group[];
  lanternGlows: THREE.Mesh[];
  dispose: () => void;
}

/**
 * Builds the entire low-poly Indonesian village ("Kampung Sebelah") using
 * composite 3-12 part THREE.Group models, varied PBR roughness, and grounded bases.
 */
export function buildVillageWorld(maxAnisotropy: number, enableShadows: boolean): VillageWorld {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const swayTrees: THREE.Group[] = [];
  const lanternGlows: THREE.Mesh[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const grassTex = trackTex(createGrassTexture(maxAnisotropy));
  const pavingTex = trackTex(createPavingBlockTexture(maxAnisotropy));
  const clayTex = trackTex(createClayTileTexture(maxAnisotropy));
  const awningTex = trackTex(createAwningTexture(maxAnisotropy));
  const woodTex = trackTex(createWoodTexture(maxAnisotropy));

  // Shared materials with varied roughness >= 0.25 between adjacent surfaces
  const grassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: grassTex,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );
  const pavingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: pavingTex,
      roughness: 0.85,
      metalness: 0.02,
    }),
  );
  const curbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9b968d,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );
  const plasterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf7eedc,
      roughness: 0.84,
      metalness: 0.0,
    }),
  );
  const brickDadoMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb57557,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );
  const stonePlinthMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7a7772,
      roughness: 0.9,
      metalness: 0.05,
    }),
  );
  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: woodTex,
      roughness: 0.72,
      metalness: 0.0,
    }),
  );
  const darkWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c3a21,
      roughness: 0.74,
      metalness: 0.0,
    }),
  );
  const bambooMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc8a962,
      roughness: 0.62,
      metalness: 0.0,
    }),
  );
  const clayRoofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: clayTex,
      roughness: 0.68,
      metalness: 0.04,
    }),
  );
  const roofRidgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa13f22,
      roughness: 0.65,
      metalness: 0.05,
    }),
  );
  const glassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdff5ff,
      roughness: 0.14,
      metalness: 0.15,
      transparent: true,
      opacity: 0.68,
    }),
  );
  const awningMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: awningTex,
      roughness: 0.78,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
  );
  const warmGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff3c4,
      emissive: 0xffb347,
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.0,
    }),
  );
  const metalTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b444b,
      roughness: 0.35,
      metalness: 0.7,
    }),
  );

  const setShadows = (obj: THREE.Object3D, cast = true, receive = true) => {
    if (!enableShadows) return;
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = cast;
        child.receiveShadow = receive;
      }
    });
  };

  // 1. Extended Green Grass Meadow (90m radius so world fades naturally into horizon fog)
  const groundGeo = trackGeo(new THREE.CircleGeometry(92, 48));
  groundGeo.rotateX(-Math.PI / 2);
  const groundMesh = new THREE.Mesh(groundGeo, grassMat);
  groundMesh.position.y = 0;
  if (enableShadows) {
    groundMesh.receiveShadow = true;
    groundMesh.castShadow = false;
  }
  root.add(groundMesh);

  // Subtle low-poly grassy mounds around perimeter
  const hillGeo = trackGeo(new THREE.ConeGeometry(9, 3.2, 7));
  const hillMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x62aa3f, roughness: 0.92, flatShading: true }),
  );
  const hillAngles = [0.2, 1.0, 1.9, 2.7, 3.5, 4.4, 5.2, 5.9];
  hillAngles.forEach((ang, idx) => {
    const dist = 34 + (idx % 2) * 7;
    const hill = new THREE.Mesh(hillGeo, hillMat);
    hill.position.set(Math.cos(ang) * dist, 1.1, Math.sin(ang) * dist);
    hill.scale.set(1.2 + (idx % 3) * 0.25, 0.8 + (idx % 2) * 0.4, 1.1);
    hill.rotation.y = ang;
    root.add(hill);
  });

  // 2. Jalan Paving Blok Desa (Offset >= +0.02 on Y to prevent Z-fighting)
  const buildPavingRoad = () => {
    const roadGroup = new THREE.Group();

    // Main north-south lane
    const mainLaneGeo = trackGeo(new THREE.BoxGeometry(3.4, 0.05, 22));
    const mainLane = new THREE.Mesh(mainLaneGeo, pavingMat);
    mainLane.position.set(0, 0.025, 1.5);
    roadGroup.add(mainLane);

    // East-west village cross-lane connecting Rumah Warga <-> Plaza <-> Warung
    const crossLaneGeo = trackGeo(new THREE.BoxGeometry(10.8, 0.05, 3.2));
    const crossLane = new THREE.Mesh(crossLaneGeo, pavingMat);
    crossLane.position.set(0, 0.026, -3.5);
    roadGroup.add(crossLane);

    // Central circular paving plaza
    const plazaGeo = trackGeo(new THREE.CylinderGeometry(2.8, 2.9, 0.055, 16));
    const plaza = new THREE.Mesh(plazaGeo, pavingMat);
    plaza.position.set(0, 0.027, -3.5);
    roadGroup.add(plaza);

    // Stone curbs (kanstin) along main lane
    const curbGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.09, 10.6));
    [-1.78, 1.78].forEach((cx) => {
      const southCurb = new THREE.Mesh(curbGeo, curbMat);
      southCurb.position.set(cx, 0.045, 3.5);
      roadGroup.add(southCurb);
    });

    const northCurbGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.09, 4.2));
    [-1.78, 1.78].forEach((cx) => {
      const northCurb = new THREE.Mesh(northCurbGeo, curbMat);
      northCurb.position.set(cx, 0.045, -7.2);
      roadGroup.add(northCurb);
    });

    setShadows(roadGroup, false, true);
    return roadGroup;
  };
  root.add(buildPavingRoad());

  // 3. Rumah Warga Tradisional (Composite 12-part THREE.Group)
  const buildRumahWarga = () => {
    const house = new THREE.Group();
    house.position.set(-6.5, 0, -4.4);

    // (1) Raised stone foundation plinth
    const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 0.35, 5.0)), stonePlinthMat);
    plinth.position.y = 0.175;
    house.add(plinth);

    // (2) Main whitewashed plaster walls
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 2.35, 4.4)), plasterMat);
    body.position.set(-0.3, 1.525, 0);
    house.add(body);

    // (3) Terracotta lower wall trim (dado)
    const dado = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.26, 0.65, 4.46)), brickDadoMat);
    dado.position.set(-0.3, 0.675, 0);
    house.add(dado);

    // (4) Front porch wooden floor (teras) on +X side facing road
    const porchFloor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.12, 4.8)), woodMat);
    porchFloor.position.set(2.05, 0.36, 0);
    house.add(porchFloor);

    // (5) Front porch steps
    const step = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.18, 1.6)), stonePlinthMat);
    step.position.set(2.75, 0.09, 0.4);
    house.add(step);

    // (6) Porch wooden pillars
    const pillarGeo = trackGeo(new THREE.BoxGeometry(0.16, 2.25, 0.16));
    [-1.95, 1.95].forEach((pz) => {
      const pillar = new THREE.Mesh(pillarGeo, darkWoodMat);
      pillar.position.set(2.42, 1.48, pz);
      house.add(pillar);
    });

    // (7) Solid door jambs & wooden front door facing +X
    const doorFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 1.75, 1.05)), darkWoodMat);
    doorFrame.position.set(1.82, 1.24, 0.4);
    house.add(doorFrame);

    const doorLeaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 1.62, 0.86)), woodMat);
    doorLeaf.position.set(1.86, 1.22, 0.4);
    house.add(doorLeaf);

    const doorKnob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.05, 8, 8)), metalTrimMat);
    doorKnob.position.set(1.92, 1.15, 0.7);
    house.add(doorKnob);

    // (8) Shuttered wooden windows (front & side)
    const addWindow = (wx: number, wy: number, wz: number, rotY = 0) => {
      const winGroup = new THREE.Group();
      winGroup.position.set(wx, wy, wz);
      winGroup.rotation.y = rotY;
      const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.92, 0.92)), darkWoodMat);
      const pane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.72, 0.72)), glassMat);
      const sill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.08, 1.05)), woodMat);
      sill.position.y = -0.46;
      winGroup.add(frame, pane, sill);
      house.add(winGroup);
    };
    addWindow(1.82, 1.55, -1.05, 0);
    addWindow(-0.3, 1.55, 2.22, Math.PI / 2);

    // (9) Wooden porch bench (balai-balai)
    const benchTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 0.08, 1.4)), woodMat);
    benchTop.position.set(2.15, 0.72, -1.1);
    const benchLeg1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.34, 0.1)), darkWoodMat);
    benchLeg1.position.set(2.15, 0.55, -1.68);
    const benchLeg2 = benchLeg1.clone();
    benchLeg2.position.z = -0.52;
    house.add(benchTop, benchLeg1, benchLeg2);

    // (10) Tiered Indonesian kampung / limasan pitched roof
    const mainRoofGeo = trackGeo(new THREE.ConeGeometry(4.1, 1.75, 4));
    mainRoofGeo.rotateY(Math.PI / 4);
    const mainRoof = new THREE.Mesh(mainRoofGeo, clayRoofMat);
    mainRoof.position.set(0.05, 3.55, 0);
    mainRoof.scale.set(1.06, 1.0, 1.02);
    house.add(mainRoof);

    // Lower porch overhang roof
    const porchRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.45, 0.14, 5.2)), clayRoofMat);
    porchRoof.position.set(2.2, 2.68, 0);
    porchRoof.rotation.z = -0.22;
    house.add(porchRoof);

    // (11) Roof ridge cap (wuwungan)
    const ridgeCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.2, 1.6)), roofRidgeMat);
    ridgeCap.position.set(0.05, 4.4, 0);
    house.add(ridgeCap);

    // (12) Porch warm lantern + potted plant on front corner
    const lanternShade = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.22, 0.16, 6)), metalTrimMat);
    lanternShade.position.set(2.42, 2.38, 0.4);
    const lanternBulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 10, 8)), warmGlowMat);
    lanternBulb.position.set(2.42, 2.26, 0.4);
    lanternGlows.push(lanternBulb);
    house.add(lanternShade, lanternBulb);

    const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.2, 0.42, 8)), brickDadoMat);
    pot.position.set(3.25, 0.21, 2.6);
    const plantMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x3b8c3b, roughness: 0.8, flatShading: true }),
    );
    const plantLeaves = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.42, 0)), plantMat);
    plantLeaves.position.set(3.25, 0.62, 2.6);
    house.add(pot, plantLeaves);

    setShadows(house, true, true);
    return house;
  };
  root.add(buildRumahWarga());

  // 4. Warung Kecil ("Warung Mbak Sari") (Composite 12-part THREE.Group)
  const buildWarung = () => {
    const warung = new THREE.Group();
    warung.position.set(6.5, 0, -3.5);

    // (1) Raised concrete/wooden floor platform
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 0.24, 3.8)), stonePlinthMat);
    base.position.y = 0.12;
    warung.add(base);

    // (2) Back & side wooden walls (open front facing -X toward village plaza)
    const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 2.3, 3.6)), plasterMat);
    backWall.position.set(1.85, 1.39, 0);
    warung.add(backWall);

    const sideWallGeo = trackGeo(new THREE.BoxGeometry(3.6, 2.3, 0.2));
    const northWall = new THREE.Mesh(sideWallGeo, woodMat);
    northWall.position.set(0.15, 1.39, -1.7);
    const southWall = new THREE.Mesh(sideWallGeo, woodMat);
    southWall.position.set(0.15, 1.39, 1.7);
    warung.add(northWall, southWall);

    // (3) Front bamboo support posts (tucked cleanly under sloped roof eaves)
    const postGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.09, 2.12, 8));
    [-1.65, 1.65].forEach((pz) => {
      const post = new THREE.Mesh(postGeo, bambooMat);
      post.position.set(-1.55, 1.28, pz);
      warung.add(post);
    });

    // (4) Serving counter facing -X
    const counterBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.92, 3.2)), woodMat);
    counterBase.position.set(-1.35, 0.7, 0);
    const counterTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.08, 3.35)), darkWoodMat);
    counterTop.position.set(-1.35, 1.18, 0);
    warung.add(counterBase, counterTop);

    // (5) Glass snack display box (etalase gorengan)
    const etalase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.56, 1.05)), glassMat);
    etalase.position.set(-1.32, 1.5, -0.75);
    const snackMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6a139, roughness: 0.75 }));
    const gorenganTray = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.14, 0.8)), snackMat);
    gorenganTray.position.set(-1.32, 1.3, -0.75);
    warung.add(etalase, gorenganTray);

    // (6) Three colorful kerupuk jars on the counter
    const jarColors = [0xe04f3e, 0x3b82f6, 0xeab308];
    jarColors.forEach((lidHex, idx) => {
      const jar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 10)), glassMat);
      jar.position.set(-1.32, 1.39, 0.35 + idx * 0.42);
      const lidMat = trackMat(new THREE.MeshStandardMaterial({ color: lidHex, roughness: 0.4 }));
      const lid = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.07, 10)), lidMat);
      lid.position.set(-1.32, 1.58, 0.35 + idx * 0.42);
      warung.add(jar, lid);
    });

    // (7) Pitched clay roof over warung
    const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.18, 4.2)), clayRoofMat);
    roof.position.set(0.25, 2.75, 0);
    roof.rotation.z = 0.18;
    warung.add(roof);

    // (8) Striped red-cream awning (tenda warung) extending over bench
    const awning = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 0.06, 3.9)), awningMat);
    awning.position.set(-2.3, 2.18, 0);
    awning.rotation.z = 0.32;
    warung.add(awning);

    // (9) Wooden sign board tucked cleanly beneath front awning beam
    const signBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.38, 1.75)), darkWoodMat);
    signBoard.position.set(-1.62, 2.08, 0);
    const signFaceMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfff5d6, roughness: 0.6 }));
    const signFace = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.28, 1.6)), signFaceMat);
    signFace.position.set(-1.67, 2.08, 0);
    warung.add(signBoard, signFace);

    // (10) Hanging warm lightbulb
    const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.1, 8, 8)), warmGlowMat);
    bulb.position.set(-1.4, 2.15, 0.2);
    lanternGlows.push(bulb);
    warung.add(bulb);

    // (11) Long wooden dining bench (bangku panjang) in front of warung
    const benchSeat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.08, 2.1)), woodMat);
    benchSeat.position.set(-2.85, 0.46, 0);
    const benchLegsGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.44, 0.1));
    [-0.75, 0.75].forEach((bz) => {
      const bLeg = new THREE.Mesh(benchLegsGeo, darkWoodMat);
      bLeg.position.set(-2.85, 0.22, bz);
      warung.add(bLeg);
    });
    warung.add(benchSeat);

    // (12) Blue drinking water gallon prop beside counter
    const gallonMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, transparent: true, opacity: 0.85 }),
    );
    const gallon = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.56, 10)), gallonMat);
    gallon.position.set(-2.35, 0.28, 2.2);
    warung.add(gallon);

    setShadows(warung, true, true);
    return warung;
  };
  root.add(buildWarung());

  // 5. Pos Kamling / Kentongan Landmark (tall focal silhouette in spawn vista)
  const buildPosKentongan = () => {
    const pos = new THREE.Group();
    pos.position.set(0.1, 0, -10.2);

    const floor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.3, 2.2)), woodMat);
    floor.position.y = 0.15;
    pos.add(floor);

    const postGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.09, 2.35, 8));
    [
      [-0.95, -0.85],
      [0.95, -0.85],
      [-0.95, 0.85],
      [0.95, 0.85],
    ].forEach(([px, pz]) => {
      const p = new THREE.Mesh(postGeo, bambooMat);
      p.position.set(px, 1.3, pz);
      pos.add(p);
    });

    // Pyramid Joglo-style roof
    const roofGeo = trackGeo(new THREE.ConeGeometry(2.1, 1.35, 4));
    roofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, clayRoofMat);
    roof.position.y = 3.05;
    pos.add(roof);

    const finial = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.22, 0.42, 4)), roofRidgeMat);
    finial.rotation.y = Math.PI / 4;
    finial.position.y = 3.85;
    pos.add(finial);

    // Hanging bamboo kentongan instrument
    const kentongan = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.65, 8)), darkWoodMat);
    kentongan.position.set(0.85, 1.75, 0.92);
    const slit = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.42, 0.12)), metalTrimMat);
    slit.position.set(0.85, 1.75, 0.99);
    pos.add(kentongan, slit);

    setShadows(pos, true, true);
    return pos;
  };
  root.add(buildPosKentongan());

  // 6. Low-Poly Tropical Trees (Composite 5-part THREE.Group with varied canopy tones)
  const leafColors = [0x4ba338, 0x5ab844, 0x3f8f33, 0x6ac24c];
  const leafMaterials = leafColors.map((hex) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.82,
        metalness: 0.0,
        flatShading: true,
      }),
    ),
  );
  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7c5334, roughness: 0.88, flatShading: true }),
  );
  const crownGeoA = trackGeo(new THREE.IcosahedronGeometry(1.15, 1));
  const crownGeoB = trackGeo(new THREE.DodecahedronGeometry(0.92, 0));

  const createLowPolyTree = (x: number, z: number, scale = 1, colorVariant = 0): THREE.Group => {
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);
    tree.scale.setScalar(scale);

    // Tapered segmented trunk
    const trunkLower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.2, 0.34, 1.6, 7)), trunkMat);
    trunkLower.position.y = 0.8;
    const trunkUpper = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.21, 1.2, 7)), trunkMat);
    trunkUpper.position.set(0.08, 2.0, 0.04);
    trunkUpper.rotation.z = -0.08;
    tree.add(trunkLower, trunkUpper);

    const canopyGroup = new THREE.Group();
    canopyGroup.position.set(0.08, 2.75, 0.04);

    const m1 = leafMaterials[colorVariant % leafMaterials.length];
    const m2 = leafMaterials[(colorVariant + 1) % leafMaterials.length];

    const cMain = new THREE.Mesh(crownGeoA, m1);
    cMain.scale.set(1.15, 0.95, 1.15);

    const cLeft = new THREE.Mesh(crownGeoB, m2);
    cLeft.position.set(-0.78, -0.25, 0.32);

    const cRight = new THREE.Mesh(crownGeoB, m1);
    cRight.position.set(0.82, -0.18, -0.28);

    const cTop = new THREE.Mesh(crownGeoB, m2);
    cTop.position.set(0.05, 0.72, 0.08);
    cTop.scale.setScalar(0.82);

    canopyGroup.add(cMain, cLeft, cRight, cTop);
    tree.add(canopyGroup);
    swayTrees.push(canopyGroup);

    setShadows(tree, true, true);
    return tree;
  };

  // Hero trees near playable yard (matches VILLAGE_CIRCLE_COLLIDERS)
  const heroTreePlacements: [number, number, number, number][] = [
    [-11.5, 3.5, 1.05, 0],
    [-12.0, -9.5, 1.2, 1],
    [11.2, 2.8, 1.0, 2],
    [11.8, -8.6, 1.18, 3],
    [-4.8, 10.6, 0.95, 1],
    [6.4, 10.2, 1.02, 0],
    [-5.8, -14.2, 1.15, 2],
    [6.8, -13.8, 1.12, 3],
  ];
  heroTreePlacements.forEach(([x, z, sc, cv]) => {
    root.add(createLowPolyTree(x, z, sc, cv));
  });

  // Outer perimeter grove (natural boundary instead of rectangular walls)
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2 + 0.15;
    // Leave southern road entrance slightly open visually
    if (Math.abs(angle - Math.PI / 2) < 0.22) continue;
    const dist = 25.5 + (i % 3) * 2.8;
    const sc = 0.95 + (i % 4) * 0.18;
    root.add(createLowPolyTree(Math.cos(angle) * dist, Math.sin(angle) * dist, sc, i));
  }

  // 7. Bamboo village fence segments (pagar bambu) & street lamp posts
  const addBambooFence = (x1: number, z1: number, x2: number, z2: number) => {
    const fence = new THREE.Group();
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);

    const railGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.04, len, 6));
    railGeo.rotateX(Math.PI / 2);

    [0.35, 0.72].forEach((ry) => {
      const rail = new THREE.Mesh(railGeo, bambooMat);
      rail.position.set((x1 + x2) / 2, ry, (z1 + z2) / 2);
      rail.rotation.y = angle;
      fence.add(rail);
    });

    const posts = Math.max(2, Math.round(len / 1.4) + 1);
    const postGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.06, 0.92, 6));
    for (let i = 0; i < posts; i++) {
      const t = i / (posts - 1);
      const p = new THREE.Mesh(postGeo, bambooMat);
      p.position.set(x1 + dx * t, 0.46, z1 + dz * t);
      fence.add(p);
    }

    setShadows(fence, true, true);
    root.add(fence);
  };

  addBambooFence(-10.5, 6.2, -3.2, 6.2);
  addBambooFence(3.2, 6.2, 10.5, 6.2);

  // Village lamp post next to the plaza
  const addLampPost = (x: number, z: number) => {
    const lamp = new THREE.Group();
    lamp.position.set(x, 0, z);
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.09, 2.9, 8)), metalTrimMat);
    pole.position.y = 1.45;
    const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 0.07, 0.07)), metalTrimMat);
    arm.position.set(0.2, 2.85, 0);
    const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.2, 0.14, 6)), metalTrimMat);
    cap.position.set(0.4, 2.76, 0);
    const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 8, 8)), warmGlowMat);
    bulb.position.set(0.4, 2.64, 0);
    lanternGlows.push(bulb);
    lamp.add(pole, arm, cap, bulb);
    setShadows(lamp, true, true);
    root.add(lamp);
  };
  addLampPost(-2.2, -0.8);
  addLampPost(2.2, -6.5);

  return {
    group: root,
    swayTrees,
    lanternGlows,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
