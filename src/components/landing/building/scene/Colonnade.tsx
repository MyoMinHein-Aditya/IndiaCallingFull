import { COLUMN } from '../constants';
import { pierXs, STOREYS } from '../facadeLayout';
import { Instances, type Placement } from './Instances';
import { useSceneResources } from './SceneResources';

const GROUND = STOREYS[0];
const COLUMN_Z = GROUND.frontZ + COLUMN.offsetZ;
const SHAFT_HEIGHT = GROUND.wallHeight - COLUMN.capitalHeight * 2;
const BASE_AND_CAPITAL_YS = [
  GROUND.baseY + COLUMN.capitalHeight / 2,
  GROUND.baseY + GROUND.wallHeight - COLUMN.capitalHeight / 2,
];

const SHAFTS: Placement[] = pierXs(GROUND).map((x) => ({
  position: [x, GROUND.baseY + COLUMN.capitalHeight + SHAFT_HEIGHT / 2, COLUMN_Z],
  scale: [COLUMN.radius * 2, SHAFT_HEIGHT, COLUMN.radius * 2],
}));

const CAPITALS: Placement[] = pierXs(GROUND).flatMap((x) =>
  BASE_AND_CAPITAL_YS.map<Placement>((y) => ({
    position: [x, y, COLUMN_Z],
    scale: [COLUMN.capital, COLUMN.capitalHeight, COLUMN.capital],
  })),
);

export function Colonnade() {
  const { geometries, materials } = useSceneResources();

  return (
    <group>
      <Instances geometry={geometries.column} material={materials.plaster} placements={SHAFTS} />
      <Instances geometry={geometries.box} material={materials.plaster} placements={CAPITALS} />
    </group>
  );
}
