import { PLINTH } from '../constants';
import { Instances, type Placement } from './Instances';
import { useSceneResources } from './SceneResources';

const GROUND_RADIUS = 18;

const TREES = [
  { x: -9.6, z: -0.5, size: 1.4 },
  { x: 9.4, z: -1.2, size: 1.6 },
  { x: 9.9, z: 2.6, size: 1 },
];

const TRUNKS: Placement[] = TREES.map(({ x, z, size }) => ({
  position: [x, size * 0.65, z],
  scale: [0.22, size * 1.3, 0.22],
}));

const CANOPIES: Placement[] = TREES.map(({ x, z, size }) => ({
  position: [x, size * 2, z],
  scale: [size, size * 1.1, size],
}));

const BOLLARDS: Placement[] = [-3.2, 3.2].flatMap((x) =>
  [7, 8.4, 9.8].map<Placement>((z) => ({ position: [x, 0.25, z], scale: [0.22, 0.5, 0.22] })),
);

const PATH: Placement[] = [{ position: [0, 0.015, PLINTH.frontZ + 3.6], scale: [5, 0.03, 7.2] }];

/** A little context: ground, a path to the steps, trees and bollards. */
export function Surroundings() {
  const { geometries, materials } = useSceneResources();

  return (
    <group>
      <mesh geometry={geometries.ground} material={materials.ground} rotation={[-Math.PI / 2, 0, 0]} scale={GROUND_RADIUS} receiveShadow />
      <Instances geometry={geometries.box} material={materials.plaster} placements={PATH} castShadow={false} />
      <Instances geometry={geometries.column} material={materials.stoneDeep} placements={TRUNKS} />
      <Instances geometry={geometries.foliage} material={materials.foliage} placements={CANOPIES} />
      <Instances geometry={geometries.column} material={materials.stoneDeep} placements={BOLLARDS} />
    </group>
  );
}
