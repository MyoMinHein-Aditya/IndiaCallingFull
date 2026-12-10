import { COLORS } from '../constants';

const ROWS = 7;
const COLUMNS = 2;

/** A stone lattice leaf: a frame crossed by diagonals. */
export function ElevationJaali({ x, y, width, height }: { x: number; y: number; width: number; height: number }) {
  const cellWidth = width / COLUMNS;
  const cellHeight = height / ROWS;
  const diagonals: string[] = [];

  for (let row = 0; row < ROWS; row += 1) {
    for (let column = 0; column < COLUMNS; column += 1) {
      const left = x + column * cellWidth;
      const bottom = y + row * cellHeight;
      diagonals.push(`M ${left} ${bottom} l ${cellWidth} ${cellHeight} m 0 ${-cellHeight} l ${-cellWidth} ${cellHeight}`);
    }
  }

  return (
    <g fill="none" stroke={COLORS.stoneLight}>
      <path d={diagonals.join(' ')} strokeWidth={0.05} />
      <rect x={x} y={y} width={width} height={height} strokeWidth={0.07} />
    </g>
  );
}
