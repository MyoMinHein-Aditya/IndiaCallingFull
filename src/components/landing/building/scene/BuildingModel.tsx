import { STOREYS } from '../facadeLayout';
import { Colonnade } from './Colonnade';
import { FeatureBay } from './FeatureBay';
import { Plinth } from './Plinth';
import { Rooftop } from './Rooftop';
import { StoreyShell } from './StoreyShell';
import type { FocusRef } from './types';

interface BuildingModelProps {
  focusRef: FocusRef;
  onSelectFloor?: (index: number) => void;
}

export function BuildingModel({ focusRef, onSelectFloor }: BuildingModelProps) {
  return (
    <group>
      <Plinth />
      {STOREYS.map((storey) => (
        <StoreyShell key={storey.index} storey={storey} onSelectFloor={onSelectFloor}>
          <FeatureBay storey={storey} focusRef={focusRef} />
        </StoreyShell>
      ))}
      <Colonnade />
      <Rooftop />
    </group>
  );
}
