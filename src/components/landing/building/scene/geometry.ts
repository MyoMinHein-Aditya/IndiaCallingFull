import * as THREE from 'three';
import { UPPER_OPENING, WALL_THICKNESS } from '../constants';
import { BAYS, bayCenterX, type Storey } from '../facadeLayout';

const JAALI = { depth: 0.07, frame: 0.05 } as const;

/** Front wall of a storey with every window or arch cut through, so the openings have real reveals. */
export function createWallGeometry(storey: Storey): THREE.ExtrudeGeometry {
  const halfWidth = storey.width / 2;
  const wall = new THREE.Shape()
    .moveTo(-halfWidth, 0)
    .lineTo(halfWidth, 0)
    .lineTo(halfWidth, storey.wallHeight)
    .lineTo(-halfWidth, storey.wallHeight)
    .closePath();

  for (const bay of BAYS) {
    const x = bayCenterX(storey, bay);
    const radius = storey.openingWidth / 2;
    const top = storey.sill + storey.openingHeight;
    const hole = new THREE.Path()
      .moveTo(x - radius, storey.sill)
      .lineTo(x + radius, storey.sill)
      .lineTo(x + radius, top);

    if (storey.isGround) hole.absarc(x, top, radius, 0, Math.PI, false);
    else hole.lineTo(x - radius, top);

    hole.closePath();
    wall.holes.push(hole);
  }

  return new THREE.ExtrudeGeometry(wall, { depth: WALL_THICKNESS, bevelEnabled: false, curveSegments: 16 });
}

/** A lattice leaf with diamond cut-outs, normalised to unit size; scale it to the opening it fills. */
function createJaaliGeometry(width: number, height: number, columns: number, rows: number): THREE.ExtrudeGeometry {
  // Shaped at real proportions first so the diamonds keep their form, then normalised.
  const panel = new THREE.Shape().moveTo(0, 0).lineTo(width, 0).lineTo(width, height).lineTo(0, height).closePath();
  const cellWidth = (width - JAALI.frame * 2) / columns;
  const cellHeight = (height - JAALI.frame * 2) / rows;

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const x = JAALI.frame + (column + 0.5) * cellWidth;
      const y = JAALI.frame + (row + 0.5) * cellHeight;
      const diamond = new THREE.Path()
        .moveTo(x - cellWidth * 0.4, y)
        .lineTo(x, y + cellHeight * 0.4)
        .lineTo(x + cellWidth * 0.4, y)
        .lineTo(x, y - cellHeight * 0.4)
        .closePath();
      panel.holes.push(diamond);
    }
  }

  const geometry = new THREE.ExtrudeGeometry(panel, { depth: JAALI.depth, bevelEnabled: false });
  geometry.center();
  geometry.scale(1 / width, 1 / height, 1);
  return geometry;
}

/** Shapes shared by every repeated part, all unit sized. */
export function createGeometries(typicalOpeningWidth: number) {
  return {
    box: new THREE.BoxGeometry(1, 1, 1),
    plane: new THREE.PlaneGeometry(1, 1),
    column: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
    drum: new THREE.CylinderGeometry(0.5, 0.5, 1, 24),
    sphere: new THREE.SphereGeometry(1, 20, 14),
    dome: new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    foliage: new THREE.IcosahedronGeometry(1, 1),
    ground: new THREE.CircleGeometry(1, 48),
    /** One of the two leaves that fill a window. */
    jaali: createJaaliGeometry(typicalOpeningWidth / 2, UPPER_OPENING.height, 2, 7),
    /** The fixed screen in the arch over the entrance. */
    fanlight: createJaaliGeometry(typicalOpeningWidth, typicalOpeningWidth / 2, 5, 2),
  };
}

export type SceneGeometries = ReturnType<typeof createGeometries>;
