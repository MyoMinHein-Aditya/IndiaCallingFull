import { BACK_Z, CHHATRI, PARAPET } from '../constants';
import { CHHATRI_LEVELS, CHHATRI_Z, pierXs, ROOF_Y, TOP_STOREY } from '../facadeLayout';
import { Instances, type Placement } from './Instances';
import { useSceneResources } from './SceneResources';

const { width, frontZ } = TOP_STOREY;
const WALL_Y = ROOF_Y + PARAPET.height / 2;

const PARAPET_WALLS: Placement[] = [
  ...[frontZ - PARAPET.thickness / 2, BACK_Z + PARAPET.thickness / 2].map<Placement>((z) => ({
    position: [0, WALL_Y, z],
    scale: [width, PARAPET.height, PARAPET.thickness],
  })),
  ...[-1, 1].map<Placement>((side) => ({
    position: [(side * (width - PARAPET.thickness)) / 2, WALL_Y, (frontZ + BACK_Z) / 2],
    scale: [PARAPET.thickness, PARAPET.height, frontZ - BACK_Z],
  })),
];

const PARAPET_POSTS: Placement[] = pierXs(TOP_STOREY).map((x) => ({
  position: [x, ROOF_Y + (PARAPET.height + 0.3) / 2, frontZ - PARAPET.thickness / 2],
  scale: [0.3, PARAPET.height + 0.3, 0.3],
}));

const PAVILION_COLUMNS: Placement[] = [-1, 1].flatMap((sideX) =>
  [-1, 1].map<Placement>((sideZ) => ({
    position: [
      (sideX * CHHATRI.columnSpread) / 2,
      CHHATRI_LEVELS.columnBase + CHHATRI.columnHeight / 2,
      CHHATRI_Z + (sideZ * CHHATRI.columnSpread) / 2,
    ],
    scale: [0.24, CHHATRI.columnHeight, 0.24],
  })),
);

const PAVILION_SLABS: Placement[] = [
  {
    position: [0, ROOF_Y + CHHATRI.platformHeight / 2, CHHATRI_Z],
    scale: [CHHATRI.platformWidth, CHHATRI.platformHeight, CHHATRI.platformWidth],
  },
  {
    position: [0, CHHATRI_LEVELS.roof + CHHATRI.roofHeight / 2, CHHATRI_Z],
    scale: [CHHATRI.roofWidth, CHHATRI.roofHeight, CHHATRI.roofWidth],
  },
];

export function Rooftop() {
  const { geometries, materials } = useSceneResources();

  return (
    <group>
      <Instances geometry={geometries.box} material={materials.stone} placements={PARAPET_WALLS} />
      <Instances geometry={geometries.box} material={materials.stoneLight} placements={PARAPET_POSTS} />
      <Instances geometry={geometries.box} material={materials.stoneLight} placements={PAVILION_SLABS} />
      <Instances geometry={geometries.column} material={materials.plaster} placements={PAVILION_COLUMNS} />
      <mesh
        geometry={geometries.drum}
        material={materials.stone}
        position={[0, CHHATRI_LEVELS.drum + CHHATRI.drumHeight / 2, CHHATRI_Z]}
        scale={[CHHATRI.drumRadius * 2, CHHATRI.drumHeight, CHHATRI.drumRadius * 2]}
        castShadow
      />
      <mesh
        geometry={geometries.dome}
        material={materials.stoneLight}
        position={[0, CHHATRI_LEVELS.dome, CHHATRI_Z]}
        scale={CHHATRI.domeRadius}
        castShadow
      />
      <mesh
        geometry={geometries.column}
        material={materials.ink}
        position={[0, CHHATRI_LEVELS.mast + CHHATRI.mastHeight / 2, CHHATRI_Z]}
        scale={[0.07, CHHATRI.mastHeight, 0.07]}
      />
      <mesh geometry={geometries.sphere} material={materials.saffron} position={[0, CHHATRI_LEVELS.orb, CHHATRI_Z]} scale={CHHATRI.orbRadius} />
    </group>
  );
}
