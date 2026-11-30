import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export interface WorldLightingRefs {
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  skyDome: THREE.Mesh;
  clouds: THREE.Group;
}

export function buildWorldLighting(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): WorldLightingRefs {
  const horizonColor = new THREE.Color(0xcbe7ff);
  scene.background = horizonColor;
  scene.fog = new THREE.FogExp2(0xcbe7ff, 0.0046);

  // Studio environment reflection map
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  // Procedural afternoon sky gradient dome with warm horizon haze
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 16;
  skyCanvas.height = 256;
  const sctx = skyCanvas.getContext('2d')!;
  const grad = sctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#1D4ED8');
  grad.addColorStop(0.42, '#38BDF8');
  grad.addColorStop(0.72, '#BAE6FD');
  grad.addColorStop(0.92, '#CBE7FF');
  grad.addColorStop(1.0, '#FEF3C7');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 16, 256);
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;

  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(215, 28, 18),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
  );
  scene.add(skyDome);

  // Warm sun disc & soft atmospheric corona aligned with key light
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(6.2, 14, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff7cc, fog: false })
  );
  sunDisc.position.set(105, 138, 82);
  scene.add(sunDisc);

  const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(11.5, 14, 12),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.24, depthWrite: false, fog: false })
  );
  sunHalo.position.copy(sunDisc.position);
  scene.add(sunHalo);

  // Stylized drifting sky clouds (high above arena, lightweight grouped puffs)
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0.0,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.18,
  });
  const puffGeo = new THREE.DodecahedronGeometry(1, 1);
  const cloudSpots: Array<[number, number, number, number]> = [
    [-70, 56, -65, 4.2],
    [25, 62, -85, 5.0],
    [82, 58, -32, 3.8],
    [-85, 60, 28, 4.6],
    [45, 64, 78, 4.9],
    [-20, 58, 88, 3.6],
    [0, 68, -20, 4.1],
  ];
  for (const [cx, cy, cz, scale] of cloudSpots) {
    const cGroup = new THREE.Group();
    cGroup.position.set(cx, cy, cz);
    const offsets: Array<[number, number, number, number, number, number]> = [
      [0, 0, 0, 2.2, 1.1, 1.5],
      [-1.7, -0.25, 0.2, 1.5, 0.85, 1.2],
      [1.8, -0.2, -0.1, 1.6, 0.9, 1.3],
      [0.4, 0.55, 0.1, 1.35, 0.95, 1.1],
    ];
    for (const [ox, oy, oz, sx, sy, sz] of offsets) {
      const puff = new THREE.Mesh(puffGeo, cloudMat);
      puff.position.set(ox * scale, oy * scale, oz * scale);
      puff.scale.set(sx * scale, sy * scale, sz * scale);
      cGroup.add(puff);
    }
    clouds.add(cGroup);
  }
  scene.add(clouds);

  // Warm / Cool Hemisphere Fill
  const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x3b7a57, 0.92);
  hemiLight.position.set(0, 60, 0);
  scene.add(hemiLight);

  // Sunny Afternoon Directional Key Light
  const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.6);
  keyLight.position.set(42, 64, 34);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
  keyLight.shadow.camera.near = 10;
  keyLight.shadow.camera.far = 165;
  const d = 62;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  keyLight.shadow.radius = 2.5;
  scene.add(keyLight);

  // Cool Back Rim Light
  const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.48);
  rimLight.position.set(-45, 28, -40);
  scene.add(rimLight);

  return { keyLight, hemiLight, skyDome, clouds };
}
