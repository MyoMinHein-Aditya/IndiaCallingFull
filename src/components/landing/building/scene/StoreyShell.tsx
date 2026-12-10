import { useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, type ReactNode } from 'react';
import { WALL_THICKNESS } from '../constants';
import type { Storey } from '../facadeLayout';
import { createWallGeometry } from './geometry';
import { Instances } from './Instances';
import { useSceneResources } from './SceneResources';
import { bodyBlocks, jaaliScreens, ledges, panes, sideWindows, windowTrim } from './storeyParts';

/** Pointer travel above this many pixels is a drag or scroll, not a click. */
const CLICK_SLOP = 6;

interface StoreyShellProps {
  storey: Storey;
  onSelectFloor?: (index: number) => void;
  children: ReactNode;
}

/** The fixed fabric of one storey. Clicking anywhere on it selects the floor. */
export function StoreyShell({ storey, onSelectFloor, children }: StoreyShellProps) {
  const { geometries, materials } = useSceneResources();
  const canvas = useThree((state) => state.gl.domElement);
  const wallGeometry = useMemo(() => createWallGeometry(storey), [storey]);
  const parts = useMemo(
    () => ({
      body: bodyBlocks(storey),
      ledges: ledges(storey),
      panes: panes(storey),
      trim: windowTrim(storey),
      jaali: jaaliScreens(storey),
      sides: sideWindows(storey),
    }),
    [storey],
  );

  useEffect(() => () => wallGeometry.dispose(), [wallGeometry]);
  useEffect(() => () => void (canvas.style.cursor = ''), [canvas]);

  function handleClick(event: ThreeEvent<MouseEvent>) {
    event.stopPropagation();
    if (event.delta <= CLICK_SLOP) onSelectFloor?.(storey.index);
  }

  const pointerHandlers = onSelectFloor && {
    onClick: handleClick,
    onPointerOver: () => void (canvas.style.cursor = 'pointer'),
    onPointerOut: () => void (canvas.style.cursor = ''),
  };

  return (
    <group {...pointerHandlers}>
      <mesh
        geometry={wallGeometry}
        material={materials.stone}
        position={[0, storey.baseY, storey.frontZ - WALL_THICKNESS]}
        castShadow
        receiveShadow
      />
      <Instances geometry={geometries.box} material={materials.stone} placements={parts.body} />
      <Instances geometry={geometries.box} material={materials.stoneLight} placements={parts.ledges} />
      <Instances geometry={geometries.plane} material={materials.litPane} placements={parts.panes.lit} castShadow={false} />
      <Instances geometry={geometries.plane} material={materials.dimPane} placements={parts.panes.dim} castShadow={false} />
      <Instances geometry={geometries.box} material={materials.stoneLight} placements={parts.trim.sills} />
      <Instances geometry={geometries.box} material={materials.stoneDeep} placements={parts.trim.mullions} />
      <Instances geometry={geometries.jaali} material={materials.stoneLight} placements={parts.jaali} />
      <Instances geometry={geometries.box} material={materials.stoneLight} placements={parts.sides.frames} />
      <Instances geometry={geometries.plane} material={materials.litPane} placements={parts.sides.glass} castShadow={false} />
      {children}
    </group>
  );
}
