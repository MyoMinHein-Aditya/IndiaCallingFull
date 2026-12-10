import * as THREE from 'three';
import { COLORS } from '../constants';

const FADE_SIZE = 64;

/** Alpha ramp that lets the ground dissolve into the sky painted behind the canvas. */
function createGroundFade(): THREE.DataTexture {
  const data = new Uint8Array(FADE_SIZE * FADE_SIZE * 4);
  const middle = (FADE_SIZE - 1) / 2;

  for (let y = 0; y < FADE_SIZE; y += 1) {
    for (let x = 0; x < FADE_SIZE; x += 1) {
      const distance = Math.hypot(x - middle, y - middle) / middle;
      const alpha = Math.min(Math.max((1 - distance) / 0.5, 0), 1) * 255;
      data.set([alpha, alpha, alpha, 255], (y * FADE_SIZE + x) * 4);
    }
  }

  const texture = new THREE.DataTexture(data, FADE_SIZE, FADE_SIZE);
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function matte(color: string, extra?: THREE.MeshStandardMaterialParameters) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0, ...extra });
}

export function createMaterials() {
  const groundFade = createGroundFade();
  return {
    stone: matte(COLORS.stone),
    stoneLight: matte(COLORS.stoneLight),
    stoneDeep: matte(COLORS.stoneDeep),
    plaster: matte(COLORS.plaster),
    ink: matte(COLORS.ink),
    foliage: matte(COLORS.foliage, { flatShading: true }),
    saffron: matte(COLORS.saffron, { emissive: COLORS.saffron, emissiveIntensity: 0.55 }),
    callLight: matte(COLORS.green, { emissive: COLORS.green, emissiveIntensity: 0.9 }),
    // The two window materials brighten as evening falls (see Lighting).
    litPane: matte(COLORS.glass, { roughness: 0.35, emissive: COLORS.lamp, emissiveIntensity: 0 }),
    dimPane: matte(COLORS.glass, { roughness: 0.35, emissive: COLORS.lamp, emissiveIntensity: 0 }),
    interior: matte(COLORS.stoneLight, { side: THREE.BackSide, emissive: COLORS.lamp, emissiveIntensity: 0.45 }),
    ground: matte(COLORS.stoneLight, { alphaMap: groundFade, transparent: true }),
    groundFade,
  };
}

export type SceneMaterials = ReturnType<typeof createMaterials>;
