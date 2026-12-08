import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getAura, getGlove, getTrainingMethod } from './constants';
import { getImpactFrameMotion, type GameSimulation } from './engine';
import type {
  BodyPhysique,
  CharacterCustomization,
  EnemyState,
  FaceProfile,
  HairStyleId,
  LiveWoundDecal,
  PlayerState,
  ScarLocationId,
  StanceArchetype,
} from './types';

const _targetLook = new THREE.Vector3();
const _color = new THREE.Color();

export interface SweatUniforms {
  uSweatIntensity: { value: number };
  uSweatTime: { value: number };
}

export interface BoxerRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  trunksMesh: THREE.Mesh;
  beltMesh: THREE.Mesh;
  torso: THREE.Group;
  chestMesh: THREE.Mesh;
  baseChestScale: THREE.Vector3;
  head: THREE.Group;
  headbandTail1?: THREE.Mesh;
  headbandTail2?: THREE.Mesh;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftGlove: THREE.Group;
  rightGlove: THREE.Group;
  leftGloveMat: THREE.MeshToonMaterial;
  rightGloveMat: THREE.MeshToonMaterial;
  leftTrimMat: THREE.MeshToonMaterial;
  rightTrimMat: THREE.MeshToonMaterial;
  auraRing: THREE.Mesh;
  auraMat: THREE.MeshBasicMaterial;
  scarMeshes: Record<ScarLocationId, THREE.Object3D>;
  headSkinCanvas: HTMLCanvasElement;
  headSkinTex: THREE.CanvasTexture;
  limbSkinCanvas: HTMLCanvasElement;
  limbSkinTex: THREE.CanvasTexture;
  baseSkinColor: string;
  skinDamageTier: number;
  headWoundCanvas: HTMLCanvasElement;
  headWoundTex: THREE.CanvasTexture;
  torsoWoundCanvas: HTMLCanvasElement;
  torsoWoundTex: THREE.CanvasTexture;
  paintedWoundIds: Set<number>;
  sweatUniforms: SweatUniforms;
  sweatIntensity: number;
  animState: string;
  animElapsed: number;
  strideBlend: number;
  strikeParity: number;
}

function createAnimeGradientMap(): THREE.DataTexture {
  // 4-step cel-shading luminance ramp for crisp anime shading
  const data = new Uint8Array([
    82, 82, 82, 255,
    145, 145, 145, 255,
    215, 215, 215, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function createProceduralMatTexture(
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1b2638';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 512; i += 8) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(248, 250, 252, 0.16)';
    ctx.lineWidth = 6;
    ctx.strokeRect(28, 28, 456, 456);

    ctx.strokeStyle = 'rgba(245, 158, 11, 0.42)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(256, 256, 88, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(245, 158, 11, 0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(256, 256, 66, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.25)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWoundCanvasTexture(): {
  canvas: HTMLCanvasElement;
  tex: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas, tex };
}

function fillBaseSkinCanvas(
  canvas: HTMLCanvasElement,
  skinColor: string
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = skinColor;
  ctx.fillRect(0, 0, w, h);

  // Subtle warm anime subsurface/muscle tone gradient
  const warm = ctx.createRadialGradient(
    w * 0.5,
    h * 0.45,
    w * 0.08,
    w * 0.5,
    h * 0.5,
    w * 0.58
  );
  warm.addColorStop(0, 'rgba(255, 196, 172, 0.14)');
  warm.addColorStop(0.65, 'rgba(255, 196, 172, 0.03)');
  warm.addColorStop(1, 'rgba(30, 14, 10, 0.14)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, w, h);
}

function createProceduralSkinTexture(skinColor: string): {
  canvas: HTMLCanvasElement;
  tex: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  fillBaseSkinCanvas(canvas, skinColor);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas, tex };
}

function paintWoundDecal(
  canvas: HTMLCanvasElement,
  decal: LiveWoundDecal
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const cx = decal.u * w;
  const cy = (1 - decal.v) * h;
  const r = decal.radius;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(decal.angle);

  // Soft purple-crimson anime contusion / bruising halo
  const grad = ctx.createRadialGradient(0, 0, r * 0.12, 0, 0, r);
  if (decal.kind === 'heavy') {
    grad.addColorStop(0, 'rgba(69, 10, 10, 0.85)');
    grad.addColorStop(0.45, 'rgba(127, 29, 29, 0.68)');
    grad.addColorStop(0.78, 'rgba(88, 28, 135, 0.4)');
    grad.addColorStop(1, 'rgba(88, 28, 135, 0)');
  } else if (decal.kind === 'cut') {
    grad.addColorStop(0, 'rgba(153, 27, 27, 0.72)');
    grad.addColorStop(0.55, 'rgba(127, 29, 29, 0.45)');
    grad.addColorStop(1, 'rgba(127, 29, 29, 0)');
  } else {
    grad.addColorStop(0, 'rgba(107, 33, 168, 0.56)');
    grad.addColorStop(0.5, 'rgba(153, 27, 27, 0.42)');
    grad.addColorStop(1, 'rgba(153, 27, 27, 0)');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.15, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sharp anime laceration slash & blood streaks for cuts/heavy blows
  if (decal.kind === 'cut' || decal.kind === 'heavy') {
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = decal.kind === 'heavy' ? 3.2 : 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.65, -r * 0.14);
    ctx.lineTo(-r * 0.12, r * 0.06);
    ctx.lineTo(r * 0.65, -r * 0.08);
    ctx.stroke();

    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.52, -r * 0.09);
    ctx.lineTo(r * 0.52, -r * 0.04);
    ctx.stroke();

    // Small downward blood droplets
    ctx.fillStyle = 'rgba(185, 28, 28, 0.88)';
    for (let d = -1; d <= 1; d++) {
      ctx.beginPath();
      ctx.ellipse(
        d * r * 0.28,
        r * (0.28 + Math.abs(d) * 0.12),
        1.6,
        3.6,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }

  // Manga impact scuff hatching for heavy blows
  if (decal.kind === 'heavy') {
    ctx.strokeStyle = 'rgba(254, 202, 202, 0.45)';
    ctx.lineWidth = 1.1;
    for (let s = -2; s <= 2; s++) {
      ctx.beginPath();
      ctx.moveTo(s * 3.5 - 4, -r * 0.45);
      ctx.lineTo(s * 3.5 + 4, r * 0.45);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function addOutline(
  mesh: THREE.Mesh,
  outlineMat: THREE.MeshBasicMaterial,
  scale = 1.065
): void {
  const outline = new THREE.Mesh(mesh.geometry, outlineMat);
  outline.scale.setScalar(scale);
  mesh.add(outline);
}

function applySweatShader(
  material: THREE.MeshToonMaterial,
  uniforms: SweatUniforms,
  isFabric: boolean
): void {
  material.customProgramCacheKey = () =>
    isFabric ? 'sweat-toon-fabric-v1' : 'sweat-toon-skin-v1';

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSweatIntensity = uniforms.uSweatIntensity;
    shader.uniforms.uSweatTime = uniforms.uSweatTime;
    shader.uniforms.uSweatIsFabric = { value: isFabric ? 1.0 : 0.0 };

    shader.vertexShader =
      `varying vec2 vSweatUv;\nvarying vec3 vSweatPos;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vSweatUv = uv;
        vSweatPos = position;`
      );

    shader.fragmentShader =
      `uniform float uSweatIntensity;
      uniform float uSweatTime;
      uniform float uSweatIsFabric;
      varying vec2 vSweatUv;
      varying vec3 vSweatPos;

      float sweatHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float computeSweatBeads(vec3 pos, float t, float intensity) {
        if (intensity <= 0.04) return 0.0;
        float angle = atan(pos.z, pos.x + 0.0001);
        vec2 grid = vec2(angle * 3.82 + vSweatUv.x * 2.0, pos.y * 8.5);
        float colId = floor(grid.x);
        float rnd = sweatHash(vec2(colId, floor(pos.y * 2.0) + 1.3));
        float activeCol = step(1.0 - intensity * 0.94, rnd);

        float speed = 0.45 + rnd * 0.65;
        float dropY = fract(grid.y * 0.35 + t * speed + rnd * 6.28);
        float cellX = fract(grid.x) - 0.5;
        float dy = dropY - 0.22;

        float beadDist = length(vec2(cellX * 2.1, dy * 3.4));
        float bead = smoothstep(0.29, 0.09, beadDist);
        float trail =
          smoothstep(0.14, 0.03, abs(cellX)) *
          smoothstep(0.0, 0.1, dy) *
          smoothstep(0.45, 0.05, dy) *
          0.45;
        return clamp((bead + trail) * activeCol, 0.0, 1.0);
      }\n` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          if (uSweatIsFabric > 0.5) {
            float chestMask =
              smoothstep(-0.28, 0.28, vSweatPos.y) *
              (0.45 + 0.55 * abs(sin(vSweatPos.z * 7.0 + vSweatPos.x * 5.0)));
            float soak = clamp(uSweatIntensity * chestMask * 0.95, 0.0, 0.85);
            diffuseColor.rgb *= mix(1.0, 0.62, soak);
          } else {
            float flush = clamp(uSweatIntensity * 0.42, 0.0, 0.45);
            diffuseColor.rgb = mix(
              diffuseColor.rgb,
              diffuseColor.rgb * vec3(1.07, 0.89, 0.85),
              flush
            );
          }`
        )
        .replace(
          '#include <opaque_fragment>',
          `if (uSweatIntensity > 0.02) {
            vec3 sViewDir = normalize(vViewPosition);
            vec3 sLightKey = normalize(vec3(0.42, 0.82, 0.55));
            vec3 sLightRim = normalize(vec3(-0.35, 0.55, -0.75));
            vec3 sHalfKey = normalize(sLightKey + sViewDir);
            vec3 sHalfRim = normalize(sLightRim + sViewDir);

            float specKey = pow(
              max(dot(normal, sHalfKey), 0.0),
              mix(34.0, 15.0, uSweatIntensity)
            );
            float specRim = pow(max(dot(normal, sHalfRim), 0.0), 22.0);

            float toonSpec =
              smoothstep(0.4, 0.47, specKey) * 0.85 +
              smoothstep(0.66, 0.73, specKey) * 0.45 +
              smoothstep(0.48, 0.56, specRim) * 0.45;

            float fresnelWet = pow(1.0 - max(dot(sViewDir, normal), 0.0), 3.0);
            float beads = computeSweatBeads(vSweatPos, uSweatTime, uSweatIntensity);

            if (uSweatIsFabric > 0.5) {
              outgoingLight += vec3(0.75, 0.85, 0.95) * fresnelWet * uSweatIntensity * 0.14;
            } else {
              vec3 sweatHighlight = vec3(0.95, 0.98, 1.0) * toonSpec * (uSweatIntensity * 0.6);
              vec3 sweatBeadGlow = vec3(0.92, 0.97, 1.0) * beads * (0.28 + uSweatIntensity * 0.45);
              vec3 sweatRim = vec3(0.72, 0.88, 1.0) * fresnelWet * (uSweatIntensity * 0.25);
              outgoingLight += sweatHighlight + sweatBeadGlow + sweatRim;
            }
          }
          #include <opaque_fragment>`
        );
  };
}

interface BoxerDesign {
  shirt: string;
  trunks: string;
  hair: string;
  glove: string;
  trim: string;
  skin: string;
  hasHeadband: boolean;
  headbandColor: string;
  hairStyle: HairStyleId;
  face: FaceProfile;
  physique: BodyPhysique;
  facing: number;
}

function buildBoxerRig(
  design: BoxerDesign,
  shadowTex: THREE.CanvasTexture,
  gradientMap: THREE.DataTexture,
  outlineMat: THREE.MeshBasicMaterial
): BoxerRig {
  const root = new THREE.Group();
  const phy = design.physique;

  const shadowGeo = new THREE.PlaneGeometry(1.35, 1.35);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.74,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.015;
  root.add(shadowMesh);

  const auraGeo = new THREE.RingGeometry(0.48, 0.72, 32);
  const auraMat = new THREE.MeshBasicMaterial({
    color: design.glove,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const auraRing = new THREE.Mesh(auraGeo, auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.025;
  root.add(auraRing);

  const sweatUniforms: SweatUniforms = {
    uSweatIntensity: { value: 0 },
    uSweatTime: { value: 0 },
  };

  const skinMat = new THREE.MeshToonMaterial({
    color: design.skin,
    gradientMap,
  });
  applySweatShader(skinMat, sweatUniforms, false);

  const headSkin = createProceduralSkinTexture(design.skin);
  const headSkinMat = new THREE.MeshToonMaterial({
    color: '#ffffff',
    map: headSkin.tex,
    gradientMap,
  });
  applySweatShader(headSkinMat, sweatUniforms, false);

  const limbSkin = createProceduralSkinTexture(design.skin);
  const limbSkinMat = new THREE.MeshToonMaterial({
    color: '#ffffff',
    map: limbSkin.tex,
    gradientMap,
  });
  applySweatShader(limbSkinMat, sweatUniforms, false);

  const trunksMat = new THREE.MeshToonMaterial({
    color: design.trunks,
    gradientMap,
  });
  const beltMat = new THREE.MeshToonMaterial({
    color: '#fbbf24',
    gradientMap,
  });
  const shirtMat = new THREE.MeshToonMaterial({
    color: design.shirt,
    gradientMap,
  });
  applySweatShader(shirtMat, sweatUniforms, true);
  const bootMat = new THREE.MeshToonMaterial({
    color: '#0f172a',
    gradientMap,
  });
  const soleMat = new THREE.MeshToonMaterial({
    color: '#f8fafc',
    gradientMap,
  });
  const hairMat = new THREE.MeshToonMaterial({
    color: design.hair,
    gradientMap,
  });
  const tapeMat = new THREE.MeshToonMaterial({
    color: '#f1f5f9',
    gradientMap,
  });

  // Pelvis pivot grounded at y = 0.88
  const pelvis = new THREE.Group();
  pelvis.position.y = 0.88;
  root.add(pelvis);

  const trunksMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.25, 0.3, 14),
    trunksMat
  );
  trunksMesh.scale.set(phy.waistScale, 1, phy.waistScale);
  trunksMesh.castShadow = true;
  addOutline(trunksMesh, outlineMat, 1.06);
  pelvis.add(trunksMesh);

  const beltMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.285, 0.285, 0.08, 16),
    beltMat
  );
  beltMesh.scale.set(phy.waistScale, 1, phy.waistScale);
  beltMesh.position.y = 0.12;
  pelvis.add(beltMesh);

  const makeLeg = (zOffset: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(0, -0.1, zOffset);

    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.11 * phy.legScale, 0.28, 6, 10),
      limbSkinMat
    );
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    addOutline(thigh, outlineMat, 1.07);
    legGroup.add(thigh);

    const shin = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.09 * phy.legScale, 0.24, 6, 10),
      limbSkinMat
    );
    shin.position.y = -0.5;
    shin.castShadow = true;
    addOutline(shin, outlineMat, 1.07);
    legGroup.add(shin);

    const boot = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.16, 0.17 * Math.max(0.95, phy.legScale)),
      bootMat
    );
    boot.position.set(0.04, -0.7, 0);
    boot.castShadow = true;
    addOutline(boot, outlineMat, 1.06);
    legGroup.add(boot);

    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.04, 0.18 * Math.max(0.95, phy.legScale)),
      soleMat
    );
    sole.position.set(0.04, -0.77, 0);
    legGroup.add(sole);

    return legGroup;
  };

  const legSpread = 0.13 + (phy.waistScale - 1) * 0.05;
  const leftLeg = makeLeg(-legSpread);
  const rightLeg = makeLeg(legSpread);
  pelvis.add(leftLeg, rightLeg);

  // Muscular Anime Torso
  const torso = new THREE.Group();
  torso.position.y = 0.16;
  pelvis.add(torso);

  const chestMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.33, 0.24, 0.58, 14),
    shirtMat
  );
  chestMesh.position.y = 0.28 * phy.torsoScaleY;
  chestMesh.scale.set(phy.chestScaleX, phy.torsoScaleY, phy.chestScaleZ);
  chestMesh.castShadow = true;
  addOutline(chestMesh, outlineMat, 1.055);
  torso.add(chestMesh);

  // Dynamic CanvasTexture Wound Overlay on Torso
  const torsoWound = createWoundCanvasTexture();
  const torsoWoundMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.336, 0.246, 0.582, 14, 1, true),
    new THREE.MeshBasicMaterial({
      map: torsoWound.tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  chestMesh.add(torsoWoundMesh);

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(
      0.095 * Math.max(0.95, phy.armScale * 0.92),
      0.115 * Math.max(0.95, phy.armScale * 0.95),
      0.14,
      10
    ),
    skinMat
  );
  neck.position.y = 0.6 * phy.torsoScaleY;
  torso.add(neck);

  // Head + Expressive Anime Face + Hair
  const head = new THREE.Group();
  head.position.y = 0.78 * phy.torsoScaleY;
  torso.add(head);

  const skull = new THREE.Mesh(
    new THREE.SphereGeometry(0.21, 16, 14),
    headSkinMat
  );
  skull.castShadow = true;
  addOutline(skull, outlineMat, 1.06);
  head.add(skull);

  // Dynamic CanvasTexture Wound Overlay on Head/Face
  const headWound = createWoundCanvasTexture();
  const headWoundMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.2135, 16, 14),
    new THREE.MeshBasicMaterial({
      map: headWound.tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  head.add(headWoundMesh);

  // Expressive anime eyes (sclera + iris + pupil + anime highlight dot)
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const irisMat = new THREE.MeshBasicMaterial({ color: design.face.eyeColor });
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#090b10' });
  const browMat = new THREE.MeshBasicMaterial({ color: design.hair });

  [-0.072, 0.072].forEach((ez, idx) => {
    const isLeft = idx === 0;
    if (design.face.eyeShadow) {
      const shadowPad = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.048, 0.068),
        new THREE.MeshBasicMaterial({ color: '#334155' })
      );
      shadowPad.position.set(0.175, 0.014, ez);
      head.add(shadowPad);
    }

    const eye = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.04, 0.062),
      eyeWhiteMat
    );
    eye.position.set(0.184, 0.022, ez);
    head.add(eye);

    const iris = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.034, 0.038),
      irisMat
    );
    iris.position.set(0.188, 0.02, ez);
    head.add(iris);

    const pupil = new THREE.Mesh(
      new THREE.BoxGeometry(0.043, 0.022, 0.022),
      pupilMat
    );
    pupil.position.set(0.19, 0.02, ez);
    head.add(pupil);

    const glint = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.011, 0.012),
      eyeWhiteMat
    );
    glint.position.set(0.191, 0.031, ez + (isLeft ? 0.012 : -0.012));
    head.add(glint);

    // Expressive eyebrow based on character browStyle
    const brow = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.018, 0.072),
      browMat
    );
    brow.position.set(0.19, 0.06, ez);
    const sideSign = isLeft ? 1 : -1;
    if (design.face.browStyle === 'fierce') {
      brow.rotation.x = sideSign * 0.34;
    } else if (design.face.browStyle === 'menacing') {
      brow.rotation.x = sideSign * 0.42;
      brow.position.y = 0.052;
    } else if (design.face.browStyle === 'sharp') {
      brow.rotation.x = sideSign * 0.24;
    } else if (design.face.browStyle === 'determined') {
      brow.rotation.x = sideSign * 0.2;
    } else {
      brow.rotation.x = sideSign * 0.08;
    }
    head.add(brow);
  });

  // Anime nose bridge
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.022, 0.05, 4),
    skinMat
  );
  nose.rotation.z = -Math.PI / 2;
  nose.position.set(0.21, -0.01, 0);
  head.add(nose);

  // Expressive anime mouth
  const mouthColor = design.face.mouthStyle === 'snarl' ? '#7f1d1d' : '#331c18';
  const mouthMat = new THREE.MeshBasicMaterial({ color: mouthColor });
  if (design.face.mouthStyle === 'grit') {
    const teeth = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.022, 0.075),
      eyeWhiteMat
    );
    teeth.position.set(0.188, -0.082, 0);
    head.add(teeth);
    const mouthLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.006, 0.078),
      mouthMat
    );
    mouthLine.position.set(0.19, -0.082, 0);
    head.add(mouthLine);
  } else if (design.face.mouthStyle === 'smirk') {
    const smirk = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.014, 0.074),
      mouthMat
    );
    smirk.position.set(0.188, -0.082, 0.008);
    smirk.rotation.x = -0.22;
    head.add(smirk);
  } else if (design.face.mouthStyle === 'snarl') {
    const mouthOpen = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.034, 0.076),
      mouthMat
    );
    mouthOpen.position.set(0.186, -0.085, 0);
    head.add(mouthOpen);
    const fangL = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.012, 0.062),
      eyeWhiteMat
    );
    fangL.position.set(0.188, -0.074, 0);
    head.add(fangL);
  } else {
    const calmMouth = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.011, 0.064),
      mouthMat
    );
    calmMouth.position.set(0.19, -0.082, 0);
    head.add(calmMouth);
  }

  // Signature champion mustache (e.g. Ricardo Champ)
  if (design.face.hasMustache) {
    const stache = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.016, 0.088),
      hairMat
    );
    stache.position.set(0.194, -0.056, 0);
    head.add(stache);
  }

  // Hair geometry + outlines
  if (design.hairStyle === 'buzz') {
    const buzzCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.216, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      hairMat
    );
    buzzCap.position.y = 0.01;
    head.add(buzzCap);
  } else {
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.222, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat
    );
    hairCap.position.y = 0.015;
    addOutline(hairCap, outlineMat, 1.05);
    head.add(hairCap);

    if (design.hairStyle === 'kaito' || design.hairStyle === 'sendo') {
      const spikeCount = design.hairStyle === 'sendo' ? 5 : 4;
      for (let i = 0; i < spikeCount; i++) {
        const spike = new THREE.Mesh(
          new THREE.ConeGeometry(0.065, 0.19, 6),
          hairMat
        );
        const ang = (i - (spikeCount - 1) / 2) * 0.42;
        spike.position.set(
          -0.04 + Math.cos(ang) * 0.08,
          0.24,
          Math.sin(ang) * 0.14
        );
        spike.rotation.z = -0.35;
        addOutline(spike, outlineMat, 1.07);
        head.add(spike);
      }
    } else if (design.hairStyle === 'mashiba') {
      const bangs = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.16, 0.36),
        hairMat
      );
      bangs.position.set(0.16, 0.07, 0);
      bangs.rotation.z = 0.25;
      addOutline(bangs, outlineMat, 1.06);
      head.add(bangs);
    } else if (design.hairStyle === 'volg') {
      const lockL = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.12, 0.12),
        hairMat
      );
      lockL.position.set(0.14, 0.1, -0.1);
      addOutline(lockL, outlineMat, 1.06);
      const lockR = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.12, 0.12),
        hairMat
      );
      lockR.position.set(0.14, 0.1, 0.1);
      addOutline(lockR, outlineMat, 1.06);
      head.add(lockL, lockR);
    } else if (design.hairStyle === 'miyata') {
      const sweep = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 0.2, 6),
        hairMat
      );
      sweep.position.set(-0.08, 0.21, 0.04);
      sweep.rotation.z = 0.65;
      addOutline(sweep, outlineMat, 1.06);
      head.add(sweep);
    } else if (design.hairStyle === 'ricardo') {
      const crownBand = new THREE.Mesh(
        new THREE.TorusGeometry(0.215, 0.02, 8, 24),
        beltMat
      );
      crownBand.rotation.x = Math.PI / 2;
      crownBand.position.y = 0.09;
      head.add(crownBand);
    }
  }

  let headbandTail1: THREE.Mesh | undefined;
  let headbandTail2: THREE.Mesh | undefined;
  if (design.hasHeadband) {
    const bandMat = new THREE.MeshToonMaterial({
      color: design.headbandColor,
      gradientMap,
    });
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.224, 0.224, 0.055, 20),
      bandMat
    );
    band.position.y = 0.085;
    head.add(band);

    headbandTail1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.04, 0.025),
      bandMat
    );
    headbandTail1.position.set(-0.32, 0.08, 0.04);
    headbandTail1.rotation.z = 0.18;
    head.add(headbandTail1);

    headbandTail2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.035, 0.025),
      bandMat
    );
    headbandTail2.position.set(-0.3, 0.03, -0.04);
    headbandTail2.rotation.z = 0.34;
    head.add(headbandTail2);
  }

  // 3D Scars & Bandage Wounds (toggled live without rebuilding rig)
  const scarRedMat = new THREE.MeshBasicMaterial({ color: '#dc2626' });
  const bruiseMat = new THREE.MeshBasicMaterial({
    color: '#7f1d1d',
    transparent: true,
    opacity: 0.72,
  });
  const bandageMat = new THREE.MeshToonMaterial({
    color: '#f8fafc',
    gradientMap,
  });

  const leftBrowScar = new THREE.Group();
  leftBrowScar.position.set(0.195, 0.058, -0.072);
  const lbSlash = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.055, 0.012),
    scarRedMat
  );
  lbSlash.rotation.x = 0.35;
  leftBrowScar.add(lbSlash);
  const lbStitch = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.01, 0.026),
    bandageMat
  );
  lbStitch.rotation.x = -0.25;
  leftBrowScar.add(lbStitch);
  leftBrowScar.visible = false;
  head.add(leftBrowScar);

  const rightCheekScar = new THREE.Group();
  rightCheekScar.position.set(0.185, -0.03, 0.095);
  const rcBruise = new THREE.Mesh(
    new THREE.SphereGeometry(0.038, 8, 8),
    bruiseMat
  );
  rcBruise.scale.set(0.45, 0.8, 1.0);
  rightCheekScar.add(rcBruise);
  const rcCut = new THREE.Mesh(
    new THREE.BoxGeometry(0.025, 0.012, 0.055),
    scarRedMat
  );
  rcCut.rotation.x = 0.4;
  rightCheekScar.add(rcCut);
  rightCheekScar.visible = false;
  head.add(rightCheekScar);

  const noseBridgeScar = new THREE.Mesh(
    new THREE.BoxGeometry(0.034, 0.026, 0.096),
    bandageMat
  );
  noseBridgeScar.position.set(0.196, 0.008, 0);
  noseBridgeScar.visible = false;
  head.add(noseBridgeScar);

  const lipSplitScar = new THREE.Mesh(
    new THREE.BoxGeometry(0.028, 0.026, 0.014),
    scarRedMat
  );
  lipSplitScar.position.set(0.193, -0.096, 0.026);
  lipSplitScar.visible = false;
  head.add(lipSplitScar);

  const foreheadPatchScar = new THREE.Group();
  foreheadPatchScar.position.set(0.175, 0.115, 0.075);
  foreheadPatchScar.rotation.y = -0.35;
  const fhPatch = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.048, 0.058),
    bandageMat
  );
  foreheadPatchScar.add(fhPatch);
  foreheadPatchScar.visible = false;
  head.add(foreheadPatchScar);

  const shoulderScar = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.14, 0.018),
    scarRedMat
  );
  shoulderScar.position.set(
    0.26 * phy.chestScaleX,
    0.4 * phy.torsoScaleY,
    -0.14 * phy.chestScaleZ
  );
  shoulderScar.rotation.x = 0.65;
  shoulderScar.visible = false;
  torso.add(shoulderScar);

  const scarMeshes: Record<ScarLocationId, THREE.Object3D> = {
    left_brow: leftBrowScar,
    right_cheek: rightCheekScar,
    nose_bridge: noseBridgeScar,
    lip_split: lipSplitScar,
    forehead_patch: foreheadPatchScar,
    shoulder_scar: shoulderScar,
  };

  // Arms & Cel-Shaded Boxing Gloves
  const leftGloveMat = new THREE.MeshToonMaterial({
    color: design.glove,
    gradientMap,
  });
  const rightGloveMat = leftGloveMat.clone();
  const leftTrimMat = new THREE.MeshToonMaterial({
    color: design.trim,
    gradientMap,
  });
  const rightTrimMat = leftTrimMat.clone();

  const makeArm = (
    zSide: number,
    gMat: THREE.MeshToonMaterial,
    tMat: THREE.MeshToonMaterial
  ) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(0.05, 0.5 * phy.torsoScaleY, zSide);

    const shoulder = new THREE.Mesh(
      new THREE.SphereGeometry(0.115 * phy.armScale, 10, 10),
      limbSkinMat
    );
    addOutline(shoulder, outlineMat, 1.06);
    armGroup.add(shoulder);

    const upperArm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.075 * phy.armScale, 0.24, 6, 10),
      limbSkinMat
    );
    upperArm.position.set(0.15, -0.08, 0);
    upperArm.rotation.z = Math.PI / 2.6;
    upperArm.castShadow = true;
    addOutline(upperArm, outlineMat, 1.07);
    armGroup.add(upperArm);

    const gloveGroup = new THREE.Group();
    gloveGroup.position.set(0.36, -0.02, 0);
    armGroup.add(gloveGroup);

    const wristTape = new THREE.Mesh(
      new THREE.CylinderGeometry(
        0.075 * Math.max(0.92, phy.armScale * 0.9),
        0.072 * Math.max(0.92, phy.armScale * 0.9),
        0.09,
        10
      ),
      tapeMat
    );
    wristTape.rotation.z = Math.PI / 2;
    wristTape.position.x = -0.08;
    gloveGroup.add(wristTape);

    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.088, 0.06, 12),
      tMat
    );
    cuff.rotation.z = Math.PI / 2;
    cuff.position.x = -0.02;
    gloveGroup.add(cuff);

    const gloveMain = new THREE.Mesh(
      new THREE.SphereGeometry(0.155, 14, 12),
      gMat
    );
    gloveMain.scale.set(1.22, 1.0, 0.96);
    gloveMain.position.x = 0.09;
    gloveMain.castShadow = true;
    addOutline(gloveMain, outlineMat, 1.07);
    gloveGroup.add(gloveMain);

    const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), gMat);
    thumb.position.set(0.06, -0.09, zSide > 0 ? -0.06 : 0.06);
    gloveGroup.add(thumb);

    return { armGroup, gloveGroup };
  };

  const left = makeArm(-phy.shoulderWidth, leftGloveMat, leftTrimMat);
  const right = makeArm(phy.shoulderWidth, rightGloveMat, rightTrimMat);
  torso.add(left.armGroup, right.armGroup);

  root.rotation.y = design.facing;

  return {
    root,
    pelvis,
    trunksMesh,
    beltMesh,
    torso,
    chestMesh,
    baseChestScale: new THREE.Vector3(
      phy.chestScaleX,
      phy.torsoScaleY,
      phy.chestScaleZ
    ),
    head,
    headbandTail1,
    headbandTail2,
    leftLeg,
    rightLeg,
    leftArm: left.armGroup,
    rightArm: right.armGroup,
    leftGlove: left.gloveGroup,
    rightGlove: right.gloveGroup,
    leftGloveMat,
    rightGloveMat,
    leftTrimMat,
    rightTrimMat,
    auraRing,
    auraMat,
    scarMeshes,
    headSkinCanvas: headSkin.canvas,
    headSkinTex: headSkin.tex,
    limbSkinCanvas: limbSkin.canvas,
    limbSkinTex: limbSkin.tex,
    baseSkinColor: design.skin,
    skinDamageTier: 0,
    headWoundCanvas: headWound.canvas,
    headWoundTex: headWound.tex,
    torsoWoundCanvas: torsoWound.canvas,
    torsoWoundTex: torsoWound.tex,
    paintedWoundIds: new Set<number>(),
    sweatUniforms,
    sweatIntensity: 0,
    animState: 'idle',
    animElapsed: 0,
    strideBlend: 0,
    strikeParity: 1,
  };
}

function disposeGroup(group: THREE.Object3D): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
}

function disposeRig(rig: BoxerRig): void {
  rig.headSkinTex.dispose();
  rig.limbSkinTex.dispose();
  rig.headWoundTex.dispose();
  rig.torsoWoundTex.dispose();
  disposeGroup(rig.root);
}

function paintSkinDamageTier(
  headCanvas: HTMLCanvasElement,
  limbCanvas: HTMLCanvasElement,
  tier: number
): void {
  const mkDecal = (
    id: number,
    region: 'head' | 'limb',
    u: number,
    v: number,
    radius: number,
    kind: 'bruise' | 'cut' | 'heavy',
    angle: number
  ): LiveWoundDecal => ({ id, region, u, v, radius, kind, angle });

  if (tier === 1) {
    // Tier 1 (<=78% HP): Flushed cheekbone contusion & outer shoulder abrasion
    paintWoundDecal(headCanvas, mkDecal(1, 'head', 0.42, 0.45, 16, 'bruise', 0.25));
    paintWoundDecal(limbCanvas, mkDecal(2, 'limb', 0.36, 0.6, 22, 'bruise', -0.4));
  } else if (tier === 2) {
    // Tier 2 (<=56% HP): Swollen left eye-socket bruise, brow cut & guard arm hematoma
    paintWoundDecal(headCanvas, mkDecal(3, 'head', 0.58, 0.49, 17, 'bruise', -0.2));
    paintWoundDecal(headCanvas, mkDecal(4, 'head', 0.44, 0.57, 13, 'cut', 0.38));
    paintWoundDecal(limbCanvas, mkDecal(5, 'limb', 0.65, 0.48, 24, 'bruise', 0.3));
  } else if (tier === 3) {
    // Tier 3 (<=36% HP): Deep cheek/lip laceration & deltoid slash bruise
    paintWoundDecal(headCanvas, mkDecal(6, 'head', 0.5, 0.37, 13, 'cut', -0.15));
    paintWoundDecal(headCanvas, mkDecal(7, 'head', 0.41, 0.44, 18, 'heavy', 0.42));
    paintWoundDecal(limbCanvas, mkDecal(8, 'limb', 0.48, 0.54, 24, 'cut', -0.55));
  } else if (tier >= 4) {
    // Tier 4 (<=18% HP): Severe double-cheek bruising, nose-bridge cut & heavy limb scuffing
    paintWoundDecal(headCanvas, mkDecal(9, 'head', 0.59, 0.44, 18, 'heavy', -0.35));
    paintWoundDecal(headCanvas, mkDecal(10, 'head', 0.5, 0.5, 14, 'cut', 0.1));
    paintWoundDecal(limbCanvas, mkDecal(11, 'limb', 0.28, 0.42, 26, 'heavy', 0.5));
    paintWoundDecal(limbCanvas, mkDecal(12, 'limb', 0.72, 0.58, 22, 'heavy', -0.45));
  }
}

function syncLiveWoundOverlay(
  rig: BoxerRig,
  decals: LiveWoundDecal[],
  hpRatio: number
): void {
  // Clean reset when a fresh match begins (no decals + full HP)
  if (
    decals.length === 0 &&
    hpRatio >= 0.99 &&
    (rig.paintedWoundIds.size > 0 || rig.skinDamageTier > 0)
  ) {
    fillBaseSkinCanvas(rig.headSkinCanvas, rig.baseSkinColor);
    fillBaseSkinCanvas(rig.limbSkinCanvas, rig.baseSkinColor);
    const hCtx = rig.headWoundCanvas.getContext('2d');
    const tCtx = rig.torsoWoundCanvas.getContext('2d');
    hCtx?.clearRect(0, 0, rig.headWoundCanvas.width, rig.headWoundCanvas.height);
    tCtx?.clearRect(0, 0, rig.torsoWoundCanvas.width, rig.torsoWoundCanvas.height);
    rig.headSkinTex.needsUpdate = true;
    rig.limbSkinTex.needsUpdate = true;
    rig.headWoundTex.needsUpdate = true;
    rig.torsoWoundTex.needsUpdate = true;
    rig.paintedWoundIds.clear();
    rig.skinDamageTier = 0;
    return;
  }

  let headSkinDirty = false;
  let limbSkinDirty = false;
  let headDirty = false;
  let torsoDirty = false;

  // Thresholded progressive skin bruises/cuts as significant damage accumulates
  const targetTier =
    hpRatio <= 0.18
      ? 4
      : hpRatio <= 0.36
        ? 3
        : hpRatio <= 0.56
          ? 2
          : hpRatio <= 0.78
            ? 1
            : 0;
  while (rig.skinDamageTier < targetTier) {
    rig.skinDamageTier += 1;
    paintSkinDamageTier(
      rig.headSkinCanvas,
      rig.limbSkinCanvas,
      rig.skinDamageTier
    );
    headSkinDirty = true;
    limbSkinDirty = true;
  }

  for (let i = 0; i < decals.length; i++) {
    const d = decals[i];
    if (rig.paintedWoundIds.has(d.id)) continue;
    rig.paintedWoundIds.add(d.id);
    if (d.region === 'head') {
      paintWoundDecal(rig.headSkinCanvas, d);
      paintWoundDecal(rig.headWoundCanvas, d);
      headSkinDirty = true;
      headDirty = true;
    } else if (d.region === 'limb') {
      paintWoundDecal(rig.limbSkinCanvas, d);
      limbSkinDirty = true;
    } else {
      paintWoundDecal(rig.torsoWoundCanvas, d);
      torsoDirty = true;
    }
  }

  if (headSkinDirty) rig.headSkinTex.needsUpdate = true;
  if (limbSkinDirty) rig.limbSkinTex.needsUpdate = true;
  if (headDirty) rig.headWoundTex.needsUpdate = true;
  if (torsoDirty) rig.torsoWoundTex.needsUpdate = true;
}

function buildBoxingArena(
  scene: THREE.Scene,
  anisotropy: number,
  gradientMap: THREE.DataTexture
): THREE.Group {
  const arena = new THREE.Group();

  const apronMat = new THREE.MeshToonMaterial({
    color: '#111827',
    gradientMap,
  });
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(10.6, 1.4, 7.6),
    apronMat
  );
  apron.position.y = -0.71;
  apron.receiveShadow = true;
  arena.add(apron);

  const matTexture = createProceduralMatTexture(anisotropy);
  const matMaterial = new THREE.MeshStandardMaterial({
    map: matTexture,
    roughness: 0.85,
    metalness: 0.04,
  });
  const matTop = new THREE.Mesh(
    new THREE.BoxGeometry(10.2, 0.04, 7.2),
    matMaterial
  );
  matTop.position.y = -0.02;
  matTop.receiveShadow = true;
  arena.add(matTop);

  const stadiumFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshStandardMaterial({
      color: '#07090e',
      roughness: 0.95,
      metalness: 0.05,
    })
  );
  stadiumFloor.rotation.x = -Math.PI / 2;
  stadiumFloor.position.y = -1.42;
  arena.add(stadiumFloor);

  const tierGeo = new THREE.BoxGeometry(1.4, 0.8, 1.2);
  const tierMat = new THREE.MeshStandardMaterial({
    color: '#111726',
    roughness: 0.9,
    metalness: 0.05,
  });
  const tierCount = 24;
  const tiers = new THREE.InstancedMesh(tierGeo, tierMat, tierCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < tierCount; i++) {
    const angle = (i / tierCount) * Math.PI * 2;
    const radius = 12.5 + (i % 2) * 1.8;
    dummy.position.set(
      Math.cos(angle) * radius,
      -0.4 + (i % 3) * 0.7,
      Math.sin(angle) * radius * 0.78 - 2.0
    );
    dummy.scale.set(2.4, 1 + (i % 3) * 0.8, 1.2);
    dummy.lookAt(0, 0, 0);
    dummy.updateMatrix();
    tiers.setMatrixAt(i, dummy.matrix);
  }
  tiers.computeBoundingSphere();
  arena.add(tiers);

  const postMat = new THREE.MeshStandardMaterial({
    color: '#475569',
    roughness: 0.3,
    metalness: 0.85,
  });
  const redPadMat = new THREE.MeshToonMaterial({
    color: '#dc2626',
    gradientMap,
  });
  const bluePadMat = new THREE.MeshToonMaterial({
    color: '#2563eb',
    gradientMap,
  });
  const whitePadMat = new THREE.MeshToonMaterial({
    color: '#334155',
    gradientMap,
  });

  const corners: Array<{ x: number; z: number; mat: THREE.Material }> = [
    { x: -4.85, z: -3.35, mat: redPadMat },
    { x: -4.85, z: 3.35, mat: redPadMat },
    { x: 4.85, z: -3.35, mat: bluePadMat },
    { x: 4.85, z: 3.35, mat: bluePadMat },
  ];

  corners.forEach((c, idx) => {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 2.05, 12),
      postMat
    );
    post.position.set(c.x, 1.0, c.z);
    post.castShadow = true;
    arena.add(post);

    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 1.35, 12),
      idx === 1 || idx === 3 ? c.mat : whitePadMat
    );
    pad.position.set(c.x, 1.15, c.z);
    arena.add(pad);
  });

  const ropeColors = ['#ef4444', '#f8fafc', '#3b82f6'];
  const ropeHeights = [1.72, 1.24, 0.76];

  ropeHeights.forEach((ry, idx) => {
    const ropeMat = new THREE.MeshToonMaterial({
      color: ropeColors[idx],
      gradientMap,
    });

    const backRope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 9.7, 10),
      ropeMat
    );
    backRope.rotation.z = Math.PI / 2;
    backRope.position.set(0, ry, -3.35);
    arena.add(backRope);

    const leftRope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 6.7, 10),
      ropeMat
    );
    leftRope.rotation.x = Math.PI / 2;
    leftRope.position.set(-4.85, ry, 0);
    arena.add(leftRope);

    const rightRope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 6.7, 10),
      ropeMat
    );
    rightRope.rotation.x = Math.PI / 2;
    rightRope.position.set(4.85, ry, 0);
    arena.add(rightRope);
  });

  const trussMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.35,
    metalness: 0.85,
  });
  const trussBar = new THREE.Mesh(
    new THREE.BoxGeometry(10.8, 0.18, 0.25),
    trussMat
  );
  trussBar.position.set(0, 5.4, -1.5);
  arena.add(trussBar);

  const bulbMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
  for (let i = -2; i <= 2; i++) {
    const lamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.26, 0.28, 12),
      trussMat
    );
    lamp.position.set(i * 2.1, 5.2, -1.4);
    arena.add(lamp);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), bulbMat);
    bulb.position.set(i * 2.1, 5.05, -1.4);
    arena.add(bulb);
  }

  scene.add(arena);
  return arena;
}

function getEnemyHairStyle(name: string): HairStyleId {
  if (name.includes('Miyata')) return 'miyata';
  if (name.includes('Mashiba')) return 'mashiba';
  if (name.includes('Sendo')) return 'sendo';
  if (name.includes('Volg')) return 'volg';
  return 'ricardo';
}

function getCustomSignature(c: CharacterCustomization): string {
  return [
    c.skinColor,
    c.hairStyle,
    c.hairColor,
    c.eyeColor,
    c.browStyle,
    c.mouthStyle,
    c.hasHeadband ? '1' : '0',
    c.headbandColor,
    c.shirtColor,
    c.trunksColor,
    c.trainingId,
  ].join('|');
}

function syncFighterWounds(
  rig: BoxerRig,
  permanentScars: ScarLocationId[],
  showPermanent: boolean,
  hpRatio: number
): void {
  const active = new Set<ScarLocationId>();
  if (showPermanent) {
    permanentScars.forEach((id) => active.add(id));
  }
  // Temporary match wounds progressively show as the fighter takes damage
  if (hpRatio < 0.72) active.add('right_cheek');
  if (hpRatio < 0.52) active.add('lip_split');
  if (hpRatio < 0.36) active.add('nose_bridge');
  if (hpRatio < 0.24) {
    active.add('left_brow');
    active.add('forehead_patch');
  }

  (Object.keys(rig.scarMeshes) as ScarLocationId[]).forEach((key) => {
    rig.scarMeshes[key].visible = active.has(key);
  });
}

function smoothBlend(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function punchArc(phase: number, peakDuration: number): number {
  const u = THREE.MathUtils.clamp(phase / peakDuration, 0, 1);
  return Math.pow(Math.sin(u * Math.PI), 0.52);
}

function animateBoxerRig(
  rig: BoxerRig,
  state: string,
  stance: StanceArchetype,
  walk: number,
  vx: number,
  vz: number,
  facingAngle: number,
  tick: number,
  deltaSec: number,
  auraGlow: number,
  auraColor: string,
  telegraphPulse: boolean,
  shoulderWidth: number,
  torsoScaleY: number
): void {
  if (rig.animState !== state) {
    rig.animState = state;
    rig.animElapsed = 0;
    if (state === 'jab' || state === 'hook') {
      rig.strikeParity = 1 - rig.strikeParity;
    }
  } else {
    rig.animElapsed += deltaSec;
  }
  const phase = rig.animElapsed;
  const parity = rig.strikeParity;

  // Compute local movement velocity relative to boxer facing for smooth footwork lean
  const cosF = Math.cos(facingAngle);
  const sinF = Math.sin(facingAngle);
  const localFwd = THREE.MathUtils.clamp((vx * cosF - vz * sinF) * 11, -1, 1);
  const localSide = THREE.MathUtils.clamp((vx * sinF + vz * cosF) * 11, -1, 1);
  const moveMag = THREE.MathUtils.clamp(Math.hypot(vx, vz) * 11, 0, 1);
  rig.strideBlend = THREE.MathUtils.damp(rig.strideBlend, moveMag, 12, deltaSec);

  const isIdle = state === 'idle';
  const t = tick * 0.12;
  const sw = shoulderWidth;
  const armY = 0.5 * torsoScaleY;

  // Stance-specific base idle postures
  let basePelvisX = 0;
  let basePelvisY = 0.88;
  let basePelvisZ = 0;
  let torsoRotX = 0;
  let torsoRotY = 0;
  let torsoRotZ = -0.06;
  let headRotY = 0;
  let headRotZ = 0.04;
  let lArmPos = { x: 0.16, y: armY - 0.04, z: -sw * 0.78 };
  let rArmPos = { x: 0.22, y: armY - 0.02, z: sw * 0.72 };
  let lArmRotX = 0;
  let rArmRotX = 0;
  let lArmRotY = -0.28;
  let rArmRotY = 0.22;
  let lArmRotZ = 0.48;
  let rArmRotZ = 0.55;
  let lGloveRotZ = 0;
  let rGloveRotZ = 0;

  if (stance === 'dempsey') {
    const weave = isIdle ? Math.sin(t * 1.4) * 0.08 : 0;
    basePelvisY = 0.85 + (isIdle ? Math.abs(Math.sin(t * 1.4)) * 0.03 : 0);
    basePelvisZ = weave;
    torsoRotZ = -0.14;
    torsoRotX = isIdle ? Math.sin(t * 1.4) * 0.08 : 0;
    lArmPos = { x: 0.2, y: armY + 0.04, z: -sw * 0.6 };
    rArmPos = { x: 0.22, y: armY + 0.05, z: sw * 0.58 };
    lArmRotZ = 0.82;
    rArmRotZ = 0.86;
  } else if (stance === 'outboxer' || stance === 'miyata') {
    const bounce = isIdle ? Math.abs(Math.sin(t * 1.9)) * 0.055 : 0;
    basePelvisY = 0.89 + bounce;
    torsoRotZ = -0.02;
    torsoRotY = 0.16;
    lArmPos = { x: 0.28, y: armY - 0.12, z: -sw * 0.72 };
    rArmPos = { x: 0.16, y: armY + 0.02, z: sw * 0.64 };
    lArmRotZ = 0.28;
    rArmRotZ = 0.74;
  } else if (stance === 'mashiba') {
    basePelvisY = 0.9 + (isIdle ? Math.sin(t * 1.1) * 0.03 : 0);
    torsoRotZ = 0.05;
    torsoRotY = 0.28;
    lArmPos = { x: 0.25, y: armY - 0.28, z: -sw * 0.65 };
    rArmPos = { x: 0.18, y: armY + 0.04, z: sw * 0.62 };
    lArmRotZ = -0.35;
    rArmRotZ = 0.82;
  } else if (stance === 'sendo' || stance === 'brawler') {
    basePelvisY = 0.82 + (isIdle ? Math.sin(t * 1.2) * 0.03 : 0);
    torsoRotZ = -0.16;
    torsoRotY = -0.1;
    lArmPos = { x: 0.15, y: armY - 0.08, z: -sw * 0.88 };
    rArmPos = { x: 0.18, y: armY - 0.08, z: sw * 0.88 };
    lArmRotZ = 0.42;
    rArmRotZ = 0.45;
  } else if (stance === 'volg' || stance === 'ricardo') {
    basePelvisY = 0.88 + (isIdle ? Math.sin(t * 1.25) * 0.035 : 0);
    torsoRotZ = -0.06;
    lArmPos = { x: 0.21, y: armY + 0.06, z: -sw * 0.62 };
    rArmPos = { x: 0.2, y: armY + 0.06, z: sw * 0.6 };
    lArmRotZ = 0.78;
    rArmRotZ = 0.82;
  }

  // Smooth footwork weight-shift lean & step bounce when moving around the ring
  if (isIdle || state === 'block' || state === 'dash') {
    basePelvisY += Math.abs(Math.sin(walk)) * 0.03 * rig.strideBlend;
    torsoRotZ -= localFwd * 0.12;
    torsoRotX += localSide * 0.13;
  }

  // Heavy breathing & fatigued guard sag when stamina is low
  const fatigue = rig.sweatIntensity;
  if (fatigue > 0.12) {
    const breathRate = 0.24 + fatigue * 0.12;
    const breath = Math.sin(tick * breathRate);
    const chestExpand = 1 + (breath * 0.5 + 0.5) * 0.055 * fatigue;
    rig.chestMesh.scale.set(
      rig.baseChestScale.x * chestExpand,
      rig.baseChestScale.y,
      rig.baseChestScale.z * chestExpand
    );
    if (isIdle) {
      torsoRotZ -= fatigue * 0.05 + breath * 0.025 * fatigue;
      headRotZ += fatigue * 0.065 + breath * 0.03 * fatigue;
      lArmPos.y -= fatigue * 0.04;
      rArmPos.y -= fatigue * 0.04;
    }
  } else {
    rig.chestMesh.scale.copy(rig.baseChestScale);
  }

  // Helper to smoothly blend from current guard toward strike peak using bell curve
  const blendPose = (
    env: number,
    target: {
      px?: number;
      py?: number;
      pz?: number;
      tx?: number;
      ty?: number;
      tz?: number;
      hy?: number;
      hz?: number;
      lax?: number;
      lay?: number;
      laz?: number;
      larx?: number;
      lary?: number;
      larz?: number;
      rax?: number;
      ray?: number;
      raz?: number;
      rarx?: number;
      rary?: number;
      rarz?: number;
      lgrz?: number;
      rgrz?: number;
    }
  ) => {
    if (target.px !== undefined) basePelvisX = THREE.MathUtils.lerp(basePelvisX, target.px, env);
    if (target.py !== undefined) basePelvisY = THREE.MathUtils.lerp(basePelvisY, target.py, env);
    if (target.pz !== undefined) basePelvisZ = THREE.MathUtils.lerp(basePelvisZ, target.pz, env);
    if (target.tx !== undefined) torsoRotX = THREE.MathUtils.lerp(torsoRotX, target.tx, env);
    if (target.ty !== undefined) torsoRotY = THREE.MathUtils.lerp(torsoRotY, target.ty, env);
    if (target.tz !== undefined) torsoRotZ = THREE.MathUtils.lerp(torsoRotZ, target.tz, env);
    if (target.hy !== undefined) headRotY = THREE.MathUtils.lerp(headRotY, target.hy, env);
    if (target.hz !== undefined) headRotZ = THREE.MathUtils.lerp(headRotZ, target.hz, env);
    if (target.lax !== undefined) lArmPos.x = THREE.MathUtils.lerp(lArmPos.x, target.lax, env);
    if (target.lay !== undefined) lArmPos.y = THREE.MathUtils.lerp(lArmPos.y, target.lay, env);
    if (target.laz !== undefined) lArmPos.z = THREE.MathUtils.lerp(lArmPos.z, target.laz, env);
    if (target.larx !== undefined) lArmRotX = THREE.MathUtils.lerp(lArmRotX, target.larx, env);
    if (target.lary !== undefined) lArmRotY = THREE.MathUtils.lerp(lArmRotY, target.lary, env);
    if (target.larz !== undefined) lArmRotZ = THREE.MathUtils.lerp(lArmRotZ, target.larz, env);
    if (target.rax !== undefined) rArmPos.x = THREE.MathUtils.lerp(rArmPos.x, target.rax, env);
    if (target.ray !== undefined) rArmPos.y = THREE.MathUtils.lerp(rArmPos.y, target.ray, env);
    if (target.raz !== undefined) rArmPos.z = THREE.MathUtils.lerp(rArmPos.z, target.raz, env);
    if (target.rarx !== undefined) rArmRotX = THREE.MathUtils.lerp(rArmRotX, target.rarx, env);
    if (target.rary !== undefined) rArmRotY = THREE.MathUtils.lerp(rArmRotY, target.rary, env);
    if (target.rarz !== undefined) rArmRotZ = THREE.MathUtils.lerp(rArmRotZ, target.rarz, env);
    if (target.lgrz !== undefined) lGloveRotZ = THREE.MathUtils.lerp(lGloveRotZ, target.lgrz, env);
    if (target.rgrz !== undefined) rGloveRotZ = THREE.MathUtils.lerp(rGloveRotZ, target.rgrz, env);
  };

  if (state === 'block') {
    torsoRotZ = 0.06;
    torsoRotY = 0;
    lArmPos = { x: 0.22, y: armY + 0.1, z: -0.15 };
    rArmPos = { x: 0.24, y: armY + 0.12, z: 0.15 };
    lArmRotZ = 0.96;
    rArmRotZ = 0.96;
    lArmRotY = -0.5;
    rArmRotY = 0.5;
  } else if (state === 'dash') {
    torsoRotZ = -0.26 - localFwd * 0.08;
    torsoRotX = localSide * 0.2;
    headRotZ = 0.14;
    lArmPos = { x: 0.14, y: armY - 0.02, z: -sw * 0.78 };
    rArmPos = { x: 0.18, y: armY - 0.02, z: sw * 0.78 };
  } else if (state === 'jab') {
    const env = punchArc(phase, stance === 'outboxer' || stance === 'miyata' ? 0.18 : 0.22);
    if (stance === 'dempsey') {
      if (parity === 0) {
        // Peek-a-Boo inside slip + tight corkscrew left jab
        blendPose(env, {
          px: 0.11,
          py: 0.8,
          pz: -0.13,
          tz: -0.24,
          tx: -0.22,
          ty: -0.44,
          hy: 0.16,
          hz: 0.1,
          lax: 0.78,
          lay: armY + 0.05,
          laz: -0.04,
          larx: 0.86,
          lary: -0.12,
          larz: 0.04,
          lgrz: 0.14,
          rax: 0.24,
          ray: armY + 0.1,
          raz: sw * 0.4,
          rarz: 0.98,
        });
      } else {
        // Bob-and-weave rear straight keeping left glove glued to chin
        blendPose(env, {
          px: 0.12,
          py: 0.79,
          pz: 0.12,
          tz: -0.25,
          tx: 0.18,
          ty: 0.48,
          hy: -0.14,
          hz: 0.1,
          rax: 0.76,
          ray: armY + 0.05,
          raz: 0.04,
          rarx: -0.78,
          rary: 0.1,
          rarz: 0.04,
          rgrz: -0.14,
          lax: 0.23,
          lay: armY + 0.1,
          laz: -sw * 0.4,
          larz: 0.96,
        });
      }
    } else if (stance === 'outboxer') {
      if (parity === 0) {
        // Bladed lightning flicker-snap lead jab
        blendPose(env, {
          px: 0.16,
          py: 0.92,
          pz: -0.04,
          tz: -0.14,
          tx: -0.12,
          ty: -0.52,
          hy: 0.18,
          hz: 0.08,
          lax: 0.88,
          lay: armY + 0.06,
          laz: -0.05,
          larx: 0.58,
          lary: -0.06,
          larz: 0.02,
          lgrz: 0.12,
          rax: 0.16,
          ray: armY + 0.08,
          raz: sw * 0.54,
          rarz: 0.86,
        });
      } else {
        // Long-range counter-step laser straight
        blendPose(env, {
          px: 0.18,
          py: 0.9,
          pz: 0.05,
          tz: -0.18,
          tx: 0.1,
          ty: 0.5,
          hy: -0.16,
          hz: 0.12,
          rax: 0.86,
          ray: armY + 0.06,
          raz: 0.04,
          rarx: -0.72,
          rary: 0.04,
          rarz: 0.02,
          rgrz: -0.12,
          lax: 0.22,
          lay: armY + 0.02,
          laz: -sw * 0.58,
          larz: 0.72,
        });
      }
    } else if (stance === 'brawler') {
      if (parity === 0) {
        // Heavy shoulder-coiled power right straight
        blendPose(env, {
          px: 0.13,
          py: 0.81,
          tz: -0.28,
          tx: 0.14,
          ty: 0.48,
          hy: -0.16,
          rax: 0.76,
          ray: armY + 0.01,
          raz: 0.04,
          rarx: -0.62,
          rary: 0.08,
          rarz: 0.04,
          rgrz: -0.18,
          lax: 0.14,
          lay: armY - 0.02,
          laz: -sw * 0.72,
          larz: 0.55,
        });
      } else {
        // Lunging knuckle-rammer lead jab
        blendPose(env, {
          px: 0.15,
          py: 0.82,
          tz: -0.26,
          tx: -0.14,
          ty: -0.44,
          hy: 0.14,
          lax: 0.74,
          lay: armY + 0.01,
          laz: -0.04,
          larx: 0.55,
          lary: -0.08,
          larz: 0.05,
          lgrz: 0.16,
          rax: 0.16,
          ray: armY - 0.01,
          raz: sw * 0.72,
          rarz: 0.58,
        });
      }
    } else if (stance === 'mashiba') {
      // Multi-snap Hitman flicker whip jab
      const whip = Math.sin(phase * 32);
      blendPose(env, {
        py: 0.93,
        tz: -0.05,
        ty: 0.44,
        hy: -0.16,
        lax: 0.9,
        lay: armY + 0.04 + whip * 0.09,
        laz: -0.04,
        larz: -0.04 + whip * 0.18,
        lary: 0.06,
        lgrz: 0.22,
        rax: 0.2,
        ray: armY + 0.08,
        raz: sw * 0.52,
        rarz: 0.88,
      });
    } else if (stance === 'miyata') {
      if (parity === 0) {
        // Godspeed bladed dart jab
        blendPose(env, {
          px: 0.16,
          py: 0.9,
          tz: -0.18,
          tx: -0.2,
          ty: -0.46,
          hy: 0.18,
          lax: 0.84,
          lay: armY + 0.05,
          laz: -0.04,
          larx: 0.65,
          larz: 0.03,
          lgrz: 0.15,
        });
      } else {
        // Counter-step needle straight
        blendPose(env, {
          px: 0.16,
          py: 0.88,
          tz: -0.2,
          tx: 0.12,
          ty: 0.48,
          hy: -0.16,
          rax: 0.84,
          ray: armY + 0.05,
          raz: 0.04,
          rarx: -0.68,
          rarz: 0.03,
          rgrz: -0.15,
          lax: 0.2,
          lay: armY + 0.02,
          laz: -sw * 0.58,
          larz: 0.75,
        });
      }
    } else if (stance === 'sendo') {
      // Low-crouched wild knuckle smash jab
      const dir = parity === 0 ? -1 : 1;
      blendPose(env, {
        px: 0.12,
        py: 0.79,
        tz: -0.26,
        ty: dir * 0.48,
        hy: -dir * 0.16,
        ...(parity === 0
          ? {
              lax: 0.7,
              lay: armY + 0.03,
              laz: -0.06,
              lary: -0.42,
              larz: 0.12,
              lgrz: 0.18,
            }
          : {
              rax: 0.7,
              ray: armY + 0.03,
              raz: 0.06,
              rary: 0.42,
              rarz: 0.12,
              rgrz: -0.18,
            }),
      });
    } else if (stance === 'volg') {
      // Technical 1-2 double-snap
      const twoBlend = smoothBlend(0.075, 0.125, phase);
      blendPose(env, {
        tz: -0.18,
        ty: THREE.MathUtils.lerp(-0.36, 0.38, twoBlend),
        lax: THREE.MathUtils.lerp(0.74, 0.22, twoBlend),
        lay: armY + 0.05,
        laz: THREE.MathUtils.lerp(-0.04, -sw * 0.56, twoBlend),
        larz: THREE.MathUtils.lerp(0.04, 0.78, twoBlend),
        lgrz: THREE.MathUtils.lerp(0.12, 0, twoBlend),
        rax: THREE.MathUtils.lerp(0.2, 0.74, twoBlend),
        ray: armY + 0.05,
        raz: THREE.MathUtils.lerp(sw * 0.56, 0.04, twoBlend),
        rarz: THREE.MathUtils.lerp(0.78, 0.04, twoBlend),
        rgrz: THREE.MathUtils.lerp(0, -0.14, twoBlend),
      });
    } else {
      // Ricardo: zero-telegraph textbook piston jab
      const dir = parity === 0 ? -1 : 1;
      blendPose(env, {
        py: 0.88,
        tz: -0.16,
        ty: dir * 0.34,
        hy: -dir * 0.1,
        hz: 0.04,
        ...(parity === 0
          ? {
              lax: 0.78,
              lay: armY + 0.06,
              laz: -0.03,
              larx: 0.55,
              larz: 0.02,
              lgrz: 0.1,
              rax: 0.21,
              ray: armY + 0.08,
              raz: sw * 0.54,
              rarz: 0.88,
            }
          : {
              rax: 0.78,
              ray: armY + 0.06,
              raz: 0.03,
              rarx: -0.55,
              rarz: 0.02,
              rgrz: -0.1,
              lax: 0.21,
              lay: armY + 0.08,
              laz: -sw * 0.54,
              larz: 0.88,
            }),
      });
    }
  } else if (state === 'hook') {
    const env = punchArc(phase, 0.3);
    if (stance === 'dempsey') {
      if (parity === 0) {
        // Liver-to-chin rising shovel hook with deep Peek-a-Boo hip drop
        const lift = smoothBlend(0.04, 0.22, phase);
        blendPose(env, {
          px: 0.1,
          py: THREE.MathUtils.lerp(0.76, 0.83, lift),
          pz: -0.14,
          tz: -0.24,
          tx: -0.28,
          ty: -0.6,
          hy: 0.2,
          hz: 0.12,
          lax: 0.64,
          lay: THREE.MathUtils.lerp(armY - 0.14, armY + 0.16, lift),
          laz: 0.04,
          larx: 0.78,
          lary: -0.82,
          larz: 0.46,
          lgrz: 0.32,
          rax: 0.24,
          ray: armY + 0.1,
          raz: sw * 0.4,
          rarz: 0.98,
        });
      } else {
        // Weaving tight right upper-hook
        const lift = smoothBlend(0.04, 0.22, phase);
        blendPose(env, {
          px: 0.1,
          py: THREE.MathUtils.lerp(0.78, 0.84, lift),
          pz: 0.14,
          tz: -0.24,
          tx: 0.24,
          ty: 0.58,
          hy: -0.18,
          hz: 0.12,
          rax: 0.64,
          ray: THREE.MathUtils.lerp(armY - 0.1, armY + 0.14, lift),
          raz: -0.04,
          rarx: -0.78,
          rary: 0.84,
          rarz: 0.42,
          rgrz: -0.32,
          lax: 0.24,
          lay: armY + 0.1,
          laz: -sw * 0.4,
          larz: 0.98,
        });
      }
    } else if (stance === 'outboxer') {
      if (parity === 0) {
        // Lateral pivot left check-hook
        blendPose(env, {
          px: -0.04,
          pz: -0.22,
          py: 0.91,
          tz: -0.14,
          tx: -0.24,
          ty: -0.64,
          hy: 0.24,
          lax: 0.66,
          lay: armY + 0.1,
          laz: 0.04,
          lary: -0.92,
          larz: 0.18,
          lgrz: 0.28,
          rax: 0.18,
          ray: armY + 0.08,
          raz: sw * 0.5,
          rarz: 0.88,
        });
      } else {
        // Stepping counter right hook
        blendPose(env, {
          px: 0.12,
          pz: 0.16,
          py: 0.89,
          tz: -0.18,
          tx: 0.2,
          ty: 0.6,
          hy: -0.22,
          rax: 0.66,
          ray: armY + 0.09,
          raz: -0.03,
          rary: 0.88,
          rarz: 0.2,
          rgrz: -0.28,
          lax: 0.18,
          lay: armY + 0.06,
          laz: -sw * 0.52,
          larz: 0.84,
        });
      }
    } else if (stance === 'brawler') {
      const swing = smoothBlend(0.035, 0.095, phase);
      const retract = 1 - smoothBlend(0.24, 0.34, phase);
      const active = Math.max(0.25, retract);
      if (parity === 0) {
        // Smooth wind-up into sweeping Titan Haymaker (right)
        blendPose(active, {
          px: THREE.MathUtils.lerp(-0.06, 0.16, swing),
          py: THREE.MathUtils.lerp(0.81, 0.83, swing),
          tz: THREE.MathUtils.lerp(-0.14, -0.28, swing),
          tx: THREE.MathUtils.lerp(0, -0.2, swing),
          ty: THREE.MathUtils.lerp(-0.44, 0.72, swing),
          hy: THREE.MathUtils.lerp(0.14, -0.22, swing),
          rax: THREE.MathUtils.lerp(-0.06, 0.68, swing),
          ray: THREE.MathUtils.lerp(armY - 0.06, armY + 0.06, swing),
          raz: THREE.MathUtils.lerp(sw * 1.18, -0.14, swing),
          rarx: THREE.MathUtils.lerp(0, -0.85, swing),
          rary: THREE.MathUtils.lerp(-0.48, 0.92, swing),
          rarz: THREE.MathUtils.lerp(-0.12, 0.2, swing),
          rgrz: THREE.MathUtils.lerp(0.1, -0.34, swing),
        });
      } else {
        // Crouching Brawler heavy left body-ripper hook
        blendPose(active, {
          px: THREE.MathUtils.lerp(-0.04, 0.15, swing),
          py: THREE.MathUtils.lerp(0.79, 0.77, swing),
          tz: THREE.MathUtils.lerp(-0.16, -0.3, swing),
          tx: THREE.MathUtils.lerp(0.06, -0.24, swing),
          ty: THREE.MathUtils.lerp(0.4, -0.7, swing),
          hy: THREE.MathUtils.lerp(-0.12, 0.2, swing),
          lax: THREE.MathUtils.lerp(-0.04, 0.66, swing),
          lay: THREE.MathUtils.lerp(armY - 0.12, armY - 0.02, swing),
          laz: THREE.MathUtils.lerp(-sw * 1.15, 0.12, swing),
          larx: THREE.MathUtils.lerp(0, 0.82, swing),
          lary: THREE.MathUtils.lerp(0.44, -0.94, swing),
          larz: THREE.MathUtils.lerp(-0.1, 0.3, swing),
          lgrz: THREE.MathUtils.lerp(-0.1, 0.34, swing),
        });
      }
    } else if (stance === 'miyata') {
      // Slip-step counter check-hook with outside head tilt
      blendPose(env, {
        px: 0.06,
        pz: -0.18,
        py: 0.87,
        tz: -0.2,
        tx: -0.26,
        ty: -0.62,
        hy: 0.22,
        hz: -0.12,
        lax: 0.64,
        lay: armY + 0.09,
        laz: 0.02,
        larx: 0.64,
        lary: -0.94,
        larz: 0.22,
        lgrz: 0.3,
        rax: 0.18,
        ray: armY + 0.08,
        raz: sw * 0.5,
        rarz: 0.86,
      });
    } else if (stance === 'mashiba') {
      // Overhead Reaper scythe-chop hook (high raise -> diagonal chop)
      const chop = smoothBlend(0.04, 0.17, phase);
      blendPose(env, {
        py: THREE.MathUtils.lerp(0.95, 0.88, chop),
        tz: THREE.MathUtils.lerp(-0.04, -0.24, chop),
        tx: -0.16,
        ty: THREE.MathUtils.lerp(0.32, -0.58, chop),
        hy: THREE.MathUtils.lerp(-0.1, 0.18, chop),
        lax: THREE.MathUtils.lerp(0.45, 0.74, chop),
        lay: THREE.MathUtils.lerp(armY + 0.34, armY - 0.05, chop),
        laz: THREE.MathUtils.lerp(-sw * 0.65, 0.08, chop),
        lary: THREE.MathUtils.lerp(0.15, -0.84, chop),
        larz: THREE.MathUtils.lerp(0.95, -0.18, chop),
        lgrz: 0.34,
        rax: 0.2,
        ray: armY + 0.08,
        raz: sw * 0.5,
        rarz: 0.88,
      });
    } else if (stance === 'sendo') {
      // Osaka Tiger Smash: deep shoulder drop exploding diagonally upward
      const smash = smoothBlend(0.045, 0.16, phase);
      blendPose(env, {
        px: THREE.MathUtils.lerp(-0.05, 0.18, smash),
        py: THREE.MathUtils.lerp(0.75, 0.87, smash),
        tz: THREE.MathUtils.lerp(-0.12, -0.32, smash),
        tx: THREE.MathUtils.lerp(0.14, -0.28, smash),
        ty: THREE.MathUtils.lerp(0.38, -0.68, smash),
        hy: THREE.MathUtils.lerp(-0.14, 0.22, smash),
        lax: THREE.MathUtils.lerp(0.24, 0.68, smash),
        lay: THREE.MathUtils.lerp(armY - 0.28, armY + 0.24, smash),
        laz: THREE.MathUtils.lerp(-sw * 0.85, 0.08, smash),
        larx: THREE.MathUtils.lerp(-0.2, 0.88, smash),
        lary: THREE.MathUtils.lerp(0.22, -0.78, smash),
        larz: THREE.MathUtils.lerp(-0.35, 0.62, smash),
        lgrz: 0.32,
      });
    } else if (stance === 'volg') {
      // White Fang Twin-Angle Hook: rising left shovel -> sweeping right hook
      const fang = smoothBlend(0.08, 0.17, phase);
      blendPose(env, {
        py: 0.83,
        tz: -0.24,
        tx: THREE.MathUtils.lerp(-0.18, 0.18, fang),
        ty: THREE.MathUtils.lerp(-0.56, 0.62, fang),
        hy: THREE.MathUtils.lerp(0.16, -0.18, fang),
        lax: THREE.MathUtils.lerp(0.62, 0.2, fang),
        lay: THREE.MathUtils.lerp(armY + 0.14, armY + 0.08, fang),
        laz: THREE.MathUtils.lerp(0.04, -sw * 0.54, fang),
        lary: THREE.MathUtils.lerp(-0.78, -0.25, fang),
        larz: THREE.MathUtils.lerp(0.44, 0.86, fang),
        lgrz: THREE.MathUtils.lerp(0.28, 0, fang),
        rax: THREE.MathUtils.lerp(0.2, 0.64, fang),
        ray: THREE.MathUtils.lerp(armY + 0.08, armY + 0.09, fang),
        raz: THREE.MathUtils.lerp(sw * 0.54, -0.04, fang),
        rary: THREE.MathUtils.lerp(0.25, 0.86, fang),
        rarz: THREE.MathUtils.lerp(0.86, 0.22, fang),
        rgrz: THREE.MathUtils.lerp(0, -0.3, fang),
      });
    } else {
      // Ricardo: compact textbook champion tight hook
      const dir = parity === 0 ? -1 : 1;
      blendPose(env, {
        px: 0.08,
        py: 0.86,
        tz: -0.2,
        tx: dir * 0.18,
        ty: dir * 0.54,
        hy: -dir * 0.16,
        hz: 0.06,
        ...(parity === 0
          ? {
              lax: 0.6,
              lay: armY + 0.09,
              laz: 0.02,
              larx: 0.68,
              lary: -0.78,
              larz: 0.18,
              lgrz: 0.26,
              rax: 0.22,
              ray: armY + 0.09,
              raz: sw * 0.48,
              rarz: 0.92,
            }
          : {
              rax: 0.6,
              ray: armY + 0.09,
              raz: -0.02,
              rarx: -0.68,
              rary: 0.78,
              rarz: 0.18,
              rgrz: -0.26,
              lax: 0.22,
              lay: armY + 0.09,
              laz: -sw * 0.48,
              larz: 0.92,
            }),
      });
    }
  } else if (state === 'special') {
    const enterBlend = smoothBlend(0, 0.045, phase);
    if (stance === 'dempsey') {
      const roll = Math.sin(phase * 17);
      const bob = Math.abs(Math.cos(phase * 17));
      blendPose(enterBlend, {
        px: 0.1,
        pz: roll * 0.34,
        py: 0.78 + bob * 0.1,
        tz: -0.32,
        tx: roll * 0.36,
        ty: -roll * 0.68,
        hz: 0.16,
        lax: 0.58 + roll * 0.22,
        lay: armY + 0.03 + Math.max(0, roll) * 0.1,
        laz: -0.08,
        rax: 0.58 - roll * 0.22,
        ray: armY + 0.03 + Math.max(0, -roll) * 0.1,
        raz: 0.08,
        larx: roll * 0.7,
        rarx: -roll * 0.7,
        lary: -0.42 + roll * 0.3,
        rary: 0.42 + roll * 0.3,
        larz: 0.16,
        rarz: 0.16,
      });
    } else if (stance === 'outboxer') {
      const piston = Math.sin(phase * 28);
      blendPose(enterBlend, {
        px: 0.18,
        py: 0.9,
        tz: -0.22,
        tx: -piston * 0.14,
        ty: piston * 0.54,
        hz: 0.1,
        lax: 0.58 + piston * 0.32,
        lay: armY + 0.05,
        laz: -0.08,
        rax: 0.58 - piston * 0.32,
        ray: armY + 0.05,
        raz: 0.08,
        larx: piston * 0.45,
        rarx: -piston * 0.45,
        larz: 0.04,
        rarz: 0.04,
      });
    } else if (stance === 'brawler') {
      // Smooth Gazelle Coil -> Upward Swing -> Crushing Meteor Hammer Slam
      const leap = smoothBlend(0.05, 0.11, phase);
      const slam = smoothBlend(0.14, 0.2, phase);
      const px = THREE.MathUtils.lerp(THREE.MathUtils.lerp(-0.08, 0.14, leap), 0.2, slam);
      const py = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.75, 1.02, leap), 0.84, slam);
      const tz = THREE.MathUtils.lerp(THREE.MathUtils.lerp(-0.35, 0.08, leap), -0.38, slam);
      const ty = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0, 0.22, leap), 0.34, slam);
      const ax = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.04, 0.5, leap), 0.74, slam);
      const ay = THREE.MathUtils.lerp(THREE.MathUtils.lerp(armY - 0.24, armY + 0.46, leap), armY - 0.03, slam);
      const arz = THREE.MathUtils.lerp(THREE.MathUtils.lerp(-0.56, 1.08, leap), -0.22, slam);
      blendPose(enterBlend, {
        px,
        py,
        tz,
        ty,
        hz: THREE.MathUtils.lerp(0.04, 0.14, slam),
        lax: ax,
        lay: ay,
        laz: THREE.MathUtils.lerp(-sw * 0.9, -0.1, leap),
        rax: ax + 0.03,
        ray: ay,
        raz: THREE.MathUtils.lerp(sw * 0.9, 0.1, leap),
        larx: slam * 0.65,
        rarx: -slam * 0.65,
        larz: arz,
        rarz: arz,
      });
    } else if (stance === 'miyata') {
      const lunge = punchArc(phase, 0.32);
      blendPose(Math.max(enterBlend, lunge), {
        px: 0.26,
        py: 0.8,
        tz: -0.34,
        tx: 0.12,
        ty: 0.62,
        hz: 0.18,
        rax: 0.92,
        ray: armY + 0.04,
        raz: 0,
        rarx: -0.75,
        rary: 0.04,
        rarz: 0.02,
        lax: -0.14,
        lay: armY - 0.12,
        laz: -sw * 1.1,
        larz: -0.52,
      });
    } else if (stance === 'mashiba') {
      const scythe = smoothBlend(0.14, 0.2, phase);
      const snap = Math.sin(phase * 38);
      blendPose(enterBlend, {
        px: THREE.MathUtils.lerp(0, 0.14, scythe),
        py: THREE.MathUtils.lerp(0.93, 0.91, scythe),
        tz: THREE.MathUtils.lerp(-0.06, -0.24, scythe),
        ty: THREE.MathUtils.lerp(0.48, 0.56, scythe),
        lax: THREE.MathUtils.lerp(0.9, 0.22, scythe),
        lay: THREE.MathUtils.lerp(armY + 0.04 + snap * 0.12, armY + 0.05, scythe),
        laz: THREE.MathUtils.lerp(-0.04 + snap * 0.08, -sw * 0.62, scythe),
        larz: THREE.MathUtils.lerp(-0.04 + snap * 0.24, 0.6, scythe),
        rax: THREE.MathUtils.lerp(0.18, 0.84, scythe),
        ray: THREE.MathUtils.lerp(armY + 0.08, armY - 0.02, scythe),
        raz: THREE.MathUtils.lerp(sw * 0.56, -0.05, scythe),
        rary: THREE.MathUtils.lerp(0.1, 0.18, scythe),
        rarz: THREE.MathUtils.lerp(0.86, -0.18, scythe),
      });
    } else if (stance === 'sendo') {
      const rise = punchArc(phase, 0.34);
      blendPose(Math.max(enterBlend, rise), {
        px: 0.14,
        py: 1.01,
        tz: 0.06,
        ty: 0.56,
        tx: -0.14,
        hz: -0.06,
        rax: 0.62,
        ray: armY + 0.44,
        raz: 0.02,
        rarx: -0.45,
        rary: 0.24,
        rarz: 1.15,
        lax: 0.04,
        lay: armY - 0.14,
        laz: -sw * 0.95,
        larz: -0.3,
      });
    } else if (stance === 'volg') {
      const fang2 = smoothBlend(0.11, 0.17, phase);
      blendPose(enterBlend, {
        px: THREE.MathUtils.lerp(0.1, 0.16, fang2),
        py: THREE.MathUtils.lerp(0.9, 0.85, fang2),
        tz: THREE.MathUtils.lerp(-0.18, -0.28, fang2),
        ty: THREE.MathUtils.lerp(-0.46, 0.54, fang2),
        lax: THREE.MathUtils.lerp(0.66, 0.16, fang2),
        lay: THREE.MathUtils.lerp(armY + 0.34, armY + 0.02, fang2),
        laz: THREE.MathUtils.lerp(-0.04, -sw * 0.62, fang2),
        larz: THREE.MathUtils.lerp(0.92, 0.45, fang2),
        rax: THREE.MathUtils.lerp(0.18, 0.72, fang2),
        ray: THREE.MathUtils.lerp(armY + 0.14, armY + 0.02, fang2),
        raz: THREE.MathUtils.lerp(sw * 0.56, -0.04, fang2),
        rarx: THREE.MathUtils.lerp(0, -0.7, fang2),
        rarz: THREE.MathUtils.lerp(0.9, -0.16, fang2),
      });
    } else {
      const rapid = Math.sin(phase * 34);
      blendPose(enterBlend, {
        px: 0.1,
        py: 0.87,
        tz: -0.18,
        ty: rapid * 0.44,
        hz: 0.04,
        lax: 0.6 + rapid * 0.24,
        lay: armY + 0.05,
        laz: -0.06,
        rax: 0.6 - rapid * 0.24,
        ray: armY + 0.05,
        raz: 0.06,
        larx: rapid * 0.4,
        rarx: -rapid * 0.4,
        larz: 0.04,
        rarz: 0.04,
      });
    }
  } else if (state === 'telegraph') {
    if (stance === 'sendo') {
      basePelvisX = -0.08;
      basePelvisY = 0.74;
      torsoRotZ = -0.34;
      torsoRotY = -0.44;
      rArmPos = { x: -0.12, y: armY - 0.42, z: sw * 1.15 };
      rArmRotZ = -0.88;
    } else if (stance === 'miyata') {
      basePelvisX = -0.16;
      basePelvisY = 0.81;
      torsoRotZ = -0.16;
      torsoRotY = -0.42;
      rArmPos = { x: -0.08, y: armY - 0.14, z: sw * 0.96 };
      rArmRotZ = -0.38;
    } else if (stance === 'mashiba') {
      basePelvisY = 0.92;
      torsoRotY = 0.44;
      lArmPos = { x: 0.1, y: armY - 0.38, z: -sw * 0.88 };
      lArmRotZ = -0.62;
      rArmPos = { x: -0.05, y: armY + 0.06, z: sw * 0.96 };
      rArmRotZ = 0.68;
    } else if (stance === 'volg') {
      basePelvisY = 0.82;
      torsoRotZ = -0.22;
      lArmPos = { x: 0.04, y: armY - 0.22, z: -sw * 0.88 };
      lArmRotZ = -0.48;
      rArmPos = { x: -0.04, y: armY + 0.2, z: sw * 0.96 };
      rArmRotZ = 0.85;
    } else {
      basePelvisY = 0.85;
      torsoRotZ = -0.16;
      torsoRotY = -0.32;
      rArmPos = { x: -0.04, y: armY - 0.1, z: sw * 0.95 };
      rArmRotZ = -0.34;
    }
  } else if (state === 'backstep') {
    basePelvisX = -0.1;
    torsoRotZ = 0.22;
    headRotZ = -0.08;
  } else if (state === 'hurt') {
    basePelvisX = -0.08;
    torsoRotZ = 0.32;
    headRotZ = 0.26;
    lArmPos = { x: 0.04, y: armY - 0.14, z: -sw };
    rArmPos = { x: 0.04, y: armY - 0.14, z: sw };
  }

  // Keep eyes locked forward toward the opponent even when torso twists sharply
  headRotY = -torsoRotY * 0.68;

  // Smooth exponential damping across EVERY bone for fluid anime motion
  const poseLambda = 14;
  const moveLambda = 16;

  rig.pelvis.position.x = THREE.MathUtils.damp(
    rig.pelvis.position.x,
    basePelvisX,
    poseLambda,
    deltaSec
  );
  rig.pelvis.position.y = THREE.MathUtils.damp(
    rig.pelvis.position.y,
    basePelvisY,
    poseLambda,
    deltaSec
  );
  rig.pelvis.position.z = THREE.MathUtils.damp(
    rig.pelvis.position.z,
    basePelvisZ,
    poseLambda,
    deltaSec
  );
  rig.pelvis.rotation.y = THREE.MathUtils.damp(
    rig.pelvis.rotation.y,
    Math.sin(walk) * 0.08 * rig.strideBlend,
    moveLambda,
    deltaSec
  );

  // Keep boots cleanly flush on canvas during deep crouches/leaps
  const legGroundLift = Math.max(-0.08, 0.88 - basePelvisY) * 0.72;
  rig.leftLeg.position.y = THREE.MathUtils.damp(
    rig.leftLeg.position.y,
    -0.1 + legGroundLift,
    poseLambda,
    deltaSec
  );
  rig.rightLeg.position.y = THREE.MathUtils.damp(
    rig.rightLeg.position.y,
    -0.1 + legGroundLift,
    poseLambda,
    deltaSec
  );

  const stride = Math.sin(walk) * 0.36 * rig.strideBlend;
  rig.leftLeg.rotation.z = THREE.MathUtils.damp(
    rig.leftLeg.rotation.z,
    stride,
    moveLambda,
    deltaSec
  );
  rig.rightLeg.rotation.z = THREE.MathUtils.damp(
    rig.rightLeg.rotation.z,
    -stride,
    moveLambda,
    deltaSec
  );

  if (rig.headbandTail1 && rig.headbandTail2) {
    rig.headbandTail1.rotation.y = Math.sin(tick * 0.22) * 0.3;
    rig.headbandTail2.rotation.y = Math.cos(tick * 0.2) * 0.26;
  }

  if (auraGlow > 0) {
    rig.auraMat.color.set(auraColor);
    rig.auraMat.opacity = 0.38 + Math.sin(tick * 0.16) * 0.12;
    const s = 1 + auraGlow * 0.36 + Math.sin(tick * 0.16) * 0.06;
    rig.auraRing.scale.set(s, s, 1);
  } else {
    rig.auraMat.opacity = 0;
  }

  if (telegraphPulse) {
    const pulse = 0.5 + Math.sin(tick * 0.65) * 0.5;
    rig.leftGloveMat.emissive.set('#f59e0b');
    rig.leftGloveMat.emissiveIntensity = 0.45 + pulse * 0.85;
    rig.rightGloveMat.emissive.set('#f59e0b');
    rig.rightGloveMat.emissiveIntensity = 0.45 + pulse * 0.85;
  } else {
    rig.leftGloveMat.emissiveIntensity = 0;
    rig.rightGloveMat.emissiveIntensity = 0;
  }

  rig.torso.rotation.x = THREE.MathUtils.damp(
    rig.torso.rotation.x,
    torsoRotX,
    poseLambda,
    deltaSec
  );
  rig.torso.rotation.z = THREE.MathUtils.damp(
    rig.torso.rotation.z,
    torsoRotZ,
    poseLambda,
    deltaSec
  );
  rig.torso.rotation.y = THREE.MathUtils.damp(
    rig.torso.rotation.y,
    torsoRotY,
    poseLambda,
    deltaSec
  );
  rig.head.rotation.y = THREE.MathUtils.damp(
    rig.head.rotation.y,
    headRotY,
    poseLambda,
    deltaSec
  );
  rig.head.rotation.z = THREE.MathUtils.damp(
    rig.head.rotation.z,
    headRotZ,
    poseLambda,
    deltaSec
  );

  const armLambda = state === 'jab' || state === 'hook' || state === 'special' ? 28 : 16;
  rig.leftArm.position.x = THREE.MathUtils.damp(rig.leftArm.position.x, lArmPos.x, armLambda, deltaSec);
  rig.leftArm.position.y = THREE.MathUtils.damp(rig.leftArm.position.y, lArmPos.y, armLambda, deltaSec);
  rig.leftArm.position.z = THREE.MathUtils.damp(rig.leftArm.position.z, lArmPos.z, armLambda, deltaSec);
  rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, lArmRotX, armLambda, deltaSec);
  rig.leftArm.rotation.y = THREE.MathUtils.damp(rig.leftArm.rotation.y, lArmRotY, armLambda, deltaSec);
  rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, lArmRotZ, armLambda, deltaSec);

  rig.rightArm.position.x = THREE.MathUtils.damp(rig.rightArm.position.x, rArmPos.x, armLambda, deltaSec);
  rig.rightArm.position.y = THREE.MathUtils.damp(rig.rightArm.position.y, rArmPos.y, armLambda, deltaSec);
  rig.rightArm.position.z = THREE.MathUtils.damp(rig.rightArm.position.z, rArmPos.z, armLambda, deltaSec);
  rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, rArmRotX, armLambda, deltaSec);
  rig.rightArm.rotation.y = THREE.MathUtils.damp(rig.rightArm.rotation.y, rArmRotY, armLambda, deltaSec);
  rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, rArmRotZ, armLambda, deltaSec);

  rig.leftGlove.rotation.z = THREE.MathUtils.damp(rig.leftGlove.rotation.z, lGloveRotZ, armLambda, deltaSec);
  rig.rightGlove.rotation.z = THREE.MathUtils.damp(rig.rightGlove.rotation.z, rGloveRotZ, armLambda, deltaSec);
}

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

export interface ProjectedScreenPoint {
  xPct: number;
  yPct: number;
  visible: boolean;
}

export interface ThreeBoxingController {
  syncSimulation: (sim: GameSimulation, deltaSec: number) => void;
  getPlayerHeadScreenPos: () => ProjectedScreenPoint;
  resize: () => void;
  dispose: () => void;
  isContextLost: () => boolean;
}

export function mountThreeBoxingScene(
  container: HTMLElement,
  initialSim: GameSimulation,
  onContextLostChange?: (lost: boolean) => void
): ThreeBoxingController {
  const isSoftwareGl = (() => {
    const probe = document.createElement('canvas').getContext('webgl2');
    if (!probe) return true;
    const ext = probe.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
    const gpu = String(probe.getParameter(param));
    probe.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  })();

  const width = Math.max(320, container.clientWidth);
  const height = Math.max(200, container.clientHeight);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.setPixelRatio(
    isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
  );
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#090B10');
  scene.fog = new THREE.FogExp2('#090B10', 0.03);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
  camera.position.set(0, 2.65, 6.9);
  camera.lookAt(0, 1.35, 0);

  const hemi = new THREE.HemisphereLight('#93c5fd', '#1e293b', 0.72);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight('#fff2da', 2.35);
  keyLight.position.set(2.5, 7.5, 5.0);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 20;
  keyLight.shadow.camera.left = -6;
  keyLight.shadow.camera.right = 6;
  keyLight.shadow.camera.top = 5;
  keyLight.shadow.camera.bottom = -5;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#60a5fa', 1.45);
  rimLight.position.set(-2.0, 4.5, -5.5);
  scene.add(rimLight);

  const impactLight = new THREE.PointLight('#ffd166', 0, 5.5, 2);
  impactLight.position.set(0, 1.8, 0.5);
  scene.add(impactLight);

  const gradientMap = createAnimeGradientMap();
  const outlineMat = new THREE.MeshBasicMaterial({
    color: '#07090d',
    side: THREE.BackSide,
  });

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  buildBoxingArena(scene, maxAniso, gradientMap);

  const shadowTex = createContactShadowTexture();

  const buildPlayerRigFromSim = (p: PlayerState) => {
    const gl = getGlove(p.wins);
    const tr = getTrainingMethod(p.custom.trainingId);
    return buildBoxerRig(
      {
        shirt: p.custom.shirtColor,
        trunks: p.custom.trunksColor,
        hair: p.custom.hairColor,
        glove: gl.color,
        trim: gl.trim,
        skin: p.custom.skinColor,
        hasHeadband: p.custom.hasHeadband,
        headbandColor: p.custom.headbandColor,
        hairStyle: p.custom.hairStyle,
        face: {
          eyeColor: p.custom.eyeColor,
          browStyle: p.custom.browStyle,
          mouthStyle: p.custom.mouthStyle,
        },
        physique: tr.physique,
        facing: p.facingAngle,
      },
      shadowTex,
      gradientMap,
      outlineMat
    );
  };

  let currentCustomSig = getCustomSignature(initialSim.p.custom);
  let playerRig = buildPlayerRigFromSim(initialSim.p);
  playerRig.root.position.set(initialSim.p.x, 0, initialSim.p.z);
  scene.add(playerRig.root);

  let currentEnemyName = initialSim.e.name;
  let enemyRig = buildBoxerRig(
    {
      shirt: initialSim.e.shirt,
      trunks: initialSim.e.trunks,
      hair: initialSim.e.hair,
      glove: initialSim.e.glove,
      trim: '#f8fafc',
      skin: initialSim.e.skin,
      hasHeadband: false,
      headbandColor: '#ef4444',
      hairStyle: getEnemyHairStyle(initialSim.e.name),
      face: initialSim.e.face,
      physique: initialSim.e.physique,
      facing: initialSim.e.facingAngle,
    },
    shadowTex,
    gradientMap,
    outlineMat
  );
  enemyRig.root.position.set(initialSim.e.x, 0, initialSim.e.z);
  scene.add(enemyRig.root);

  // Anime impact shockwave rings + manga speed burst star-lines
  const ringPool: THREE.Mesh[] = [];
  const starPool: THREE.Group[] = [];
  const ringGeo = new THREE.RingGeometry(0.18, 0.3, 24);
  const shardGeo = new THREE.ConeGeometry(0.035, 0.42, 4);

  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: '#ffd166',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    m.visible = false;
    scene.add(m);
    ringPool.push(m);

    const star = new THREE.Group();
    const starMat = new THREE.MeshBasicMaterial({
      color: '#ffd166',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    for (let s = 0; s < 6; s++) {
      const shard = new THREE.Mesh(shardGeo, starMat);
      const ang = (s / 6) * Math.PI * 2;
      shard.rotation.z = ang;
      shard.position.set(-Math.sin(ang) * 0.25, Math.cos(ang) * 0.25, 0);
      star.add(shard);
    }
    star.visible = false;
    scene.add(star);
    starPool.push(star);
  }

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  let contextLost = false;
  let lastGloveName = getGlove(initialSim.p.wins).name;

  const onLost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
    onContextLostChange?.(true);
  };
  const onRestored = () => {
    contextLost = false;
    onContextLostChange?.(false);
  };
  renderer.domElement.addEventListener('webglcontextlost', onLost);
  renderer.domElement.addEventListener('webglcontextrestored', onRestored);

  const syncPlayerRig = (p: PlayerState) => {
    const sig = getCustomSignature(p.custom);
    const gl = getGlove(p.wins);
    if (sig !== currentCustomSig) {
      const oldPos = playerRig.root.position.clone();
      const oldRot = playerRig.root.rotation.y;
      scene.remove(playerRig.root);
      disposeRig(playerRig);
      currentCustomSig = sig;
      playerRig = buildPlayerRigFromSim(p);
      playerRig.root.position.copy(oldPos);
      playerRig.root.rotation.y = oldRot;
      scene.add(playerRig.root);
      lastGloveName = gl.name;
    } else if (gl.name !== lastGloveName) {
      lastGloveName = gl.name;
      playerRig.leftGloveMat.color.set(gl.color);
      playerRig.rightGloveMat.color.set(gl.color);
      playerRig.leftTrimMat.color.set(gl.trim);
      playerRig.rightTrimMat.color.set(gl.trim);
    }
    playerRig.leftGlove.scale.setScalar(gl.size);
    playerRig.rightGlove.scale.setScalar(gl.size);
  };

  const syncEnemyRig = (e: EnemyState) => {
    if (e.name !== currentEnemyName) {
      scene.remove(enemyRig.root);
      disposeRig(enemyRig);
      currentEnemyName = e.name;
      enemyRig = buildBoxerRig(
        {
          shirt: e.shirt,
          trunks: e.trunks,
          hair: e.hair,
          glove: e.glove,
          trim: '#f8fafc',
          skin: e.skin,
          hasHeadband: false,
          headbandColor: '#ef4444',
          hairStyle: getEnemyHairStyle(e.name),
          face: e.face,
          physique: e.physique,
          facing: e.facingAngle,
        },
        shadowTex,
        gradientMap,
        outlineMat
      );
      enemyRig.root.position.set(e.x, 0, e.z);
      scene.add(enemyRig.root);
    }
  };

  let afterDrawTimer = 0;
  let softwareBusy = false;
  const _headProj = new THREE.Vector3();
  const playerHeadScreen: ProjectedScreenPoint = {
    xPct: 34,
    yPct: 36,
    visible: true,
  };

  const syncSimulation = (sim: GameSimulation, deltaSec: number) => {
    if (contextLost) return;
    const dt = Math.min(0.05, Math.max(0.004, deltaSec));
    const impact = getImpactFrameMotion(sim);
    const animDt = Math.max(0.0005, dt * impact.animScale);

    const { p, e } = sim;
    syncPlayerRig(p);
    syncEnemyRig(e);

    // Smooth positional & angular damping (time-scaled during slow-motion hit-stop)
    playerRig.root.position.x = THREE.MathUtils.damp(
      playerRig.root.position.x,
      p.x,
      24,
      animDt
    );
    playerRig.root.position.z = THREE.MathUtils.damp(
      playerRig.root.position.z,
      p.z,
      24,
      animDt
    );
    const angleAlpha = 1 - Math.exp(-16 * animDt);
    playerRig.root.rotation.y = lerpAngle(
      playerRig.root.rotation.y,
      p.facingAngle,
      angleAlpha
    );

    enemyRig.root.position.x = THREE.MathUtils.damp(
      enemyRig.root.position.x,
      e.x,
      22,
      animDt
    );
    enemyRig.root.position.z = THREE.MathUtils.damp(
      enemyRig.root.position.z,
      e.z,
      22,
      animDt
    );
    enemyRig.root.rotation.y = lerpAngle(
      enemyRig.root.rotation.y,
      e.facingAngle,
      angleAlpha
    );

    // Sync permanent + dynamic live-hit CanvasTexture wound overlays
    syncFighterWounds(
      playerRig,
      p.custom.scars.map((s) => s.id),
      p.custom.showScars,
      p.hp / p.mhp
    );
    syncFighterWounds(enemyRig, e.signatureScars, true, e.hp / e.mhp);
    syncLiveWoundOverlay(playerRig, p.liveWounds, p.hp / p.mhp);
    syncLiveWoundOverlay(enemyRig, e.liveWounds, e.hp / e.mhp);

    // Update dynamic GLSL sweat shader intensity from stamina depletion & fatigue
    const roundWear = THREE.MathUtils.clamp((sim.matchRound - 1) * 0.14, 0, 0.28);
    const computeTargetSweat = (
      stm: number,
      mstm: number,
      hp: number,
      mhp: number
    ) => {
      const stmRatio = THREE.MathUtils.clamp(stm / Math.max(1, mstm), 0, 1);
      const hpRatio = THREE.MathUtils.clamp(hp / Math.max(1, mhp), 0, 1);
      const stmDrain = THREE.MathUtils.clamp((0.88 - stmRatio) / 0.88, 0, 1);
      const hpWear = THREE.MathUtils.clamp(1 - hpRatio, 0, 1);
      return THREE.MathUtils.clamp(
        stmDrain * 0.84 + hpWear * 0.28 + roundWear,
        0,
        1
      );
    };

    const pTargetSweat = computeTargetSweat(p.stm, p.mstm, p.hp, p.mhp);
    const eTargetSweat = computeTargetSweat(e.stm, e.mstm, e.hp, e.mhp);
    playerRig.sweatIntensity = THREE.MathUtils.damp(
      playerRig.sweatIntensity,
      pTargetSweat,
      pTargetSweat > playerRig.sweatIntensity ? 6.0 : 1.35,
      animDt
    );
    enemyRig.sweatIntensity = THREE.MathUtils.damp(
      enemyRig.sweatIntensity,
      eTargetSweat,
      eTargetSweat > enemyRig.sweatIntensity ? 6.0 : 1.35,
      animDt
    );
    playerRig.sweatUniforms.uSweatIntensity.value = playerRig.sweatIntensity;
    playerRig.sweatUniforms.uSweatTime.value += animDt;
    enemyRig.sweatUniforms.uSweatIntensity.value = enemyRig.sweatIntensity;
    enemyRig.sweatUniforms.uSweatTime.value += animDt;

    const pAura = getAura(p.xp);
    const tr = getTrainingMethod(p.custom.trainingId);
    animateBoxerRig(
      playerRig,
      p.state,
      p.style.id,
      p.walk,
      p.vx,
      p.vz,
      p.facingAngle,
      sim.tickCount,
      animDt,
      pAura.glow + (p.state === 'special' ? 0.65 : 0),
      p.style.accentColor,
      false,
      tr.physique.shoulderWidth,
      tr.physique.torsoScaleY
    );

    animateBoxerRig(
      enemyRig,
      e.state,
      e.stance,
      e.walk,
      e.vx,
      e.vz,
      e.facingAngle,
      sim.tickCount,
      animDt,
      sim.lv >= 4 ? 0.45 : 0,
      e.glove,
      e.state === 'telegraph',
      e.physique.shoulderWidth,
      e.physique.torsoScaleY
    );

    for (let i = 0; i < ringPool.length; i++) {
      const mesh = ringPool[i];
      const star = starPool[i];
      const burst = sim.bursts[i];
      if (burst) {
        const progress = burst.age / burst.maxAge;
        mesh.visible = true;
        mesh.position.set(burst.x, burst.y, burst.z + 0.25);
        const s = (0.8 + progress * 3.2) * burst.size;
        mesh.scale.set(s, s, 1);
        const mat = mesh.material as THREE.MeshBasicMaterial;
        mat.color.set(burst.color);
        mat.opacity = Math.max(0, 1 - progress);

        star.visible = true;
        star.position.set(burst.x, burst.y, burst.z + 0.26);
        star.rotation.z = progress * 1.4;
        const ss = (0.55 + progress * 2.1) * burst.size;
        star.scale.set(ss, ss, 1);
        const shardMat = (star.children[0] as THREE.Mesh)
          .material as THREE.MeshBasicMaterial;
        shardMat.color.set(burst.color);
        shardMat.opacity = Math.max(0, 0.9 - progress * 1.1);
      } else {
        mesh.visible = false;
        star.visible = false;
      }
    }

    // High-contrast anime impact-frame lighting during Dempsey Smash freeze
    const inAnimeFreeze = impact.active && impact.phase === 'freeze';
    if (inAnimeFreeze) {
      (scene.background as THREE.Color).set('#020307');
      hemi.intensity = 0.14;
      keyLight.intensity = 0.85;
      rimLight.intensity = 3.4;
      impactLight.color.set('#fef08a');
      impactLight.position.set((p.x + e.x) * 0.5, 1.5, (p.z + e.z) * 0.5 + 0.65);
      impactLight.intensity = 10.5;
    } else {
      (scene.background as THREE.Color).set('#090B10');
      hemi.intensity = 0.72;
      keyLight.intensity = 2.35;
      rimLight.intensity = 1.45;
      if (sim.bursts.length > 0) {
        const latest = sim.bursts[sim.bursts.length - 1];
        _color.set(latest.color);
        impactLight.color.copy(_color);
        impactLight.position.set(latest.x, latest.y, latest.z + 0.6);
        impactLight.intensity = 4.5 * (1 - latest.age / latest.maxAge);
      } else {
        impactLight.intensity = 0;
      }
    }

    const midX = (p.x + e.x) * 0.5;
    const midZ = (p.z + e.z) * 0.5;
    const sep = Math.hypot(e.x - p.x, e.z - p.z);
    const impactZoom = impact.active
      ? (1 - impact.progress) * (inAnimeFreeze ? 1.25 : 0.75)
      : 0;
    const targetZ = THREE.MathUtils.clamp(
      5.3 + sep * 0.42 + midZ * 0.5 - impactZoom,
      4.15,
      8.2
    );
    const shakeX = sim.sk > 0 ? (Math.random() - 0.5) * sim.sk * 0.22 : 0;
    const shakeY = sim.sk > 0 ? (Math.random() - 0.5) * sim.sk * 0.15 : 0;
    const camLambda = inAnimeFreeze ? 14 : 6;

    camera.position.x = THREE.MathUtils.damp(
      camera.position.x,
      midX * 0.72 + shakeX,
      camLambda,
      dt
    );
    camera.position.y = THREE.MathUtils.damp(
      camera.position.y,
      (inAnimeFreeze ? 2.15 : 2.45) + shakeY,
      camLambda,
      dt
    );
    camera.position.z = THREE.MathUtils.damp(
      camera.position.z,
      targetZ,
      inAnimeFreeze ? 12 : 4.8,
      dt
    );

    _targetLook.x = THREE.MathUtils.damp(_targetLook.x, midX * 0.85, 9, dt);
    _targetLook.y = THREE.MathUtils.damp(
      _targetLook.y,
      inAnimeFreeze ? 1.38 : 1.32,
      9,
      dt
    );
    _targetLook.z = THREE.MathUtils.damp(_targetLook.z, midZ * 0.65, 9, dt);
    camera.lookAt(_targetLook);
    if (impact.active) {
      camera.rotateZ((1 - impact.progress) * 0.036);
    }

    camera.updateMatrixWorld();
    _headProj.set(
      playerRig.root.position.x,
      2.36,
      playerRig.root.position.z
    );
    _headProj.project(camera);
    playerHeadScreen.visible = _headProj.z >= -1 && _headProj.z <= 1;
    playerHeadScreen.xPct = THREE.MathUtils.clamp(
      (_headProj.x * 0.5 + 0.5) * 100,
      12,
      88
    );
    playerHeadScreen.yPct = THREE.MathUtils.clamp(
      (-_headProj.y * 0.5 + 0.5) * 100,
      20,
      78
    );

    if (isSoftwareGl) {
      if (softwareBusy) return;
      softwareBusy = true;
      renderer.render(scene, camera);
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (sync && st === gl.UNSIGNALED) {
          afterDrawTimer = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          afterDrawTimer = window.setTimeout(() => {
            softwareBusy = false;
          }, 80);
        }
      };
      afterDrawTimer = window.setTimeout(poll, 5);
    } else {
      renderer.render(scene, camera);
    }
  };

  const resize = () => {
    const w = Math.max(320, container.clientWidth);
    const h = Math.max(200, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
  };

  const dispose = () => {
    window.clearTimeout(afterDrawTimer);
    renderer.domElement.removeEventListener('webglcontextlost', onLost);
    renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
    disposeRig(playerRig);
    disposeRig(enemyRig);
    disposeGroup(scene);
    gradientMap.dispose();
    outlineMat.dispose();
    envTex.dispose();
    shadowTex.dispose();
    renderer.dispose();
  };

  return {
    syncSimulation,
    getPlayerHeadScreenPos: () => playerHeadScreen,
    resize,
    dispose,
    isContextLost: () => contextLost,
  };
}
