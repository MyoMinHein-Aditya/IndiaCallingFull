import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { STOREYS } from '../facadeLayout';
import { createGeometries, type SceneGeometries } from './geometry';
import { createMaterials, type SceneMaterials } from './materials';

interface SceneResources {
  geometries: SceneGeometries;
  materials: SceneMaterials;
}

const ResourcesContext = createContext<SceneResources | null>(null);

/** Creates the shared geometries and materials once and disposes them with the scene. */
export function SceneResourcesProvider({ children }: { children: ReactNode }) {
  const resources = useMemo(
    () => ({ geometries: createGeometries(STOREYS[0].openingWidth), materials: createMaterials() }),
    [],
  );

  useEffect(
    () => () => {
      Object.values(resources.geometries).forEach((geometry) => geometry.dispose());
      Object.values(resources.materials).forEach((material) => material.dispose());
    },
    [resources],
  );

  return <ResourcesContext.Provider value={resources}>{children}</ResourcesContext.Provider>;
}

export function useSceneResources(): SceneResources {
  const resources = useContext(ResourcesContext);
  if (!resources) throw new Error('useSceneResources must be used inside SceneResourcesProvider');
  return resources;
}
