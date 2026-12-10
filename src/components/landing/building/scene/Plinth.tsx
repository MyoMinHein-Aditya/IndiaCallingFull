import { PLINTH, STEPS } from '../constants';
import { Instances, type Placement } from './Instances';
import { useSceneResources } from './SceneResources';

const DEPTH = PLINTH.frontZ - PLINTH.backZ;
const MIDDLE_Z = (PLINTH.frontZ + PLINTH.backZ) / 2;
const RISER = PLINTH.height / STEPS.count;

const BASE: Placement[] = [{ position: [0, PLINTH.height / 2, MIDDLE_Z], scale: [PLINTH.width, PLINTH.height, DEPTH] }];

const COPING_AND_STEPS: Placement[] = [
  { position: [0, PLINTH.height - 0.07, MIDDLE_Z], scale: [PLINTH.width + 0.2, 0.14, DEPTH + 0.2] },
  ...Array.from({ length: STEPS.count }, (_, step): Placement => {
    const reach = (STEPS.count - step) * STEPS.tread;
    return {
      position: [0, (step + 0.5) * RISER, PLINTH.frontZ + reach / 2],
      scale: [STEPS.width + (STEPS.count - 1 - step) * STEPS.tread, RISER, reach],
    };
  }),
];

export function Plinth() {
  const { geometries, materials } = useSceneResources();

  return (
    <group>
      <Instances geometry={geometries.box} material={materials.stoneDeep} placements={BASE} />
      <Instances geometry={geometries.box} material={materials.stoneLight} placements={COPING_AND_STEPS} />
    </group>
  );
}
