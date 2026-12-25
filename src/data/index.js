import { FK_FLOORS } from './fkFloors.js';
import { HOSPITAL_FLOORS } from './hospitalFloors.js';
import { PARKING_FLOORS } from './parkingFloors.js';
import { asset } from '../utils/assets.js';

export const FLOORS = [...HOSPITAL_FLOORS, ...PARKING_FLOORS, ...FK_FLOORS].map((floor) => ({
  ...floor,
  planImage: asset(floor.planImage),
  // The same sheet at twice the size, fetched once a visitor zooms in.
  planImageLarge: asset(floor.planImage.replace('.webp', '_hd.webp')),
  installations: floor.installations.map((i) => ({ ...i, renderImage: i.renderImage && asset(i.renderImage) })),
}));

export const getFloorById = (id) => FLOORS.find((f) => f.id === id) ?? null;
export const getFloorByMeshName = (name) => FLOORS.find((f) => f.meshName === name) ?? null;
export const getFloorsByBuilding = (building) => FLOORS.filter((f) => f.building === building);
