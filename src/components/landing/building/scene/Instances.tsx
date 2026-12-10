import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';

type Vector = [number, number, number];

export interface Placement {
  position: Vector;
  scale: Vector;
  rotationY?: number;
}

interface InstancesProps {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  placements: readonly Placement[];
  castShadow?: boolean;
}

/** Draws every placement of one shape and material in a single draw call. */
export function Instances({ geometry, material, placements, castShadow = true }: InstancesProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();

    placements.forEach(({ position, scale, rotationY = 0 }, index) => {
      dummy.position.set(...position);
      dummy.scale.set(...scale);
      dummy.rotation.set(0, rotationY, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [placements]);

  if (placements.length === 0) return null;

  return (
    <instancedMesh ref={meshRef} args={[geometry, material, placements.length]} castShadow={castShadow} receiveShadow />
  );
}
