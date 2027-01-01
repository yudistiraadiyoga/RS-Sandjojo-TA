import { FK_FLOORS } from './fkFloors.js';
import { HOSPITAL_FLOORS } from './hospitalFloors.js';
import { PARKING_FLOORS } from './parkingFloors.js';
import { asset } from '../utils/assets.js';
import { findPublic } from '../utils/publicFiles.js';

/** The render named in the data, or the file that is waited for once it is in public/renders. */
const renderOf = ({ renderImage, suggestedFile }) => {
  const path = renderImage ?? findPublic(suggestedFile);
  return path && asset(path);
};

export const FLOORS = [...HOSPITAL_FLOORS, ...PARKING_FLOORS, ...FK_FLOORS].map((floor) => ({
  ...floor,
  planImage: asset(floor.planImage),
  // The same sheet at twice the size, fetched once a visitor zooms in.
  planImageLarge: asset(floor.planImage.replace('.webp', '_hd.webp')),
  installations: floor.installations.map((i) => ({ ...i, renderImage: renderOf(i) })),
}));

export const getFloorById = (id) => FLOORS.find((f) => f.id === id) ?? null;
export const getFloorByMeshName = (name) => FLOORS.find((f) => f.meshName === name) ?? null;
export const getFloorsByBuilding = (building) => FLOORS.filter((f) => f.building === building);
