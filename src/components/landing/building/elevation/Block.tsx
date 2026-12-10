interface BlockProps {
  x?: number;
  y: number;
  width: number;
  height: number;
  fill: string;
}

/** A rectangle given by its centre line and bottom edge, the way the building is measured. */
export function Block({ x = 0, y, width, height, fill }: BlockProps) {
  return <rect x={x - width / 2} y={y} width={width} height={height} fill={fill} />;
}
