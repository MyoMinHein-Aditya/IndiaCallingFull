import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type * as THREE from 'three';
import { FEATURE_BAY, WALL_THICKNESS } from '../constants';
import { bayCenterX, type Storey } from '../facadeLayout';
import { opennessAt } from '../focus';
import { useSceneResources } from './SceneResources';
import { roomSize } from './storeyParts';
import type { FocusRef } from './types';

const SCREEN_INSET = 0.22;
const CALL_LIGHT_RADIUS = 0.13;

/**
 * The centre bay of a floor: a lit room behind two screen leaves that slide
 * into the wall when the floor is in focus, and a green call light above.
 */
export function FeatureBay({ storey, focusRef }: { storey: Storey; focusRef: FocusRef }) {
  const { geometries, materials } = useSceneResources();
  const leftLeaf = useRef<THREE.Mesh>(null);
  const rightLeaf = useRef<THREE.Mesh>(null);
  const callLight = useRef<THREE.Mesh>(null);
  const occupant = useRef<THREE.Group>(null);

  const { baseY, sill, openingWidth, openingHeight, frontZ, isGround } = storey;
  const x = bayCenterX(storey, FEATURE_BAY);
  const leafWidth = openingWidth / 2;
  const floorY = baseY + sill;
  const screenZ = frontZ - SCREEN_INSET;
  const room = roomSize(storey);
  const deskZ = frontZ - WALL_THICKNESS - room.depth * 0.55;
  const lightY = floorY + openingHeight + (isGround ? openingWidth / 2 + 0.22 : 0.24);

  useFrame(() => {
    const openness = opennessAt(focusRef.current, storey.index);
    // Each leaf stops just short of fully hidden, so it still reads as a sliding screen.
    const offset = leafWidth / 2 + openness * leafWidth * 0.9;
    if (leftLeaf.current) leftLeaf.current.position.x = x - offset;
    if (rightLeaf.current) rightLeaf.current.position.x = x + offset;
    callLight.current?.scale.setScalar(Math.max(openness * CALL_LIGHT_RADIUS, 0.001));
    // Seen through a closed screen the silhouette only reads as noise.
    if (occupant.current) occupant.current.visible = openness > 0;
  });

  return (
    <group>
      <mesh
        geometry={geometries.box}
        material={materials.interior}
        position={[x, baseY + room.height / 2, frontZ - WALL_THICKNESS - room.depth / 2]}
        scale={[room.width, room.height, room.depth]}
      />
      {/* Desk, and someone at it. */}
      <group ref={occupant} visible={false}>
        <mesh geometry={geometries.box} material={materials.stoneDeep} position={[x, floorY + 0.4, deskZ]} scale={[openingWidth * 0.7, 0.8, 0.4]} />
        <mesh geometry={geometries.column} material={materials.ink} position={[x, floorY + 0.8, deskZ - 0.32]} scale={[0.46, 0.7, 0.3]} />
        <mesh geometry={geometries.sphere} material={materials.ink} position={[x, floorY + 1.36, deskZ - 0.32]} scale={0.18} />
      </group>

      {/* Ground doors are solid leaves under a fixed screen in the arch; upper leaves are jaali. */}
      {[leftLeaf, rightLeaf].map((leaf, side) => (
        <mesh
          key={side}
          ref={leaf}
          geometry={isGround ? geometries.box : geometries.jaali}
          material={isGround ? materials.stoneDeep : materials.stoneLight}
          position={[x + ((side === 0 ? -1 : 1) * leafWidth) / 2, floorY + openingHeight / 2, screenZ]}
          scale={[leafWidth, openingHeight, isGround ? 0.09 : 1]}
          castShadow
        />
      ))}
      {isGround && (
        <mesh
          geometry={geometries.fanlight}
          material={materials.stoneLight}
          position={[x, floorY + openingHeight + openingWidth / 4, screenZ]}
          scale={[openingWidth, openingWidth / 2, 1]}
        />
      )}

      <mesh ref={callLight} geometry={geometries.sphere} material={materials.callLight} position={[x, lightY, frontZ + 0.08]} scale={0.001} />
    </group>
  );
}
