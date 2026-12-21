import { HOSPITAL_FLOORS } from './hospitalFloors.js';
import { PARKING_FLOORS } from './parkingFloors.js';

export const FLOORS = [...HOSPITAL_FLOORS, ...PARKING_FLOORS];

export const getFloorById = (id) => FLOORS.find((f) => f.id === id) ?? null;
export const getFloorByMeshName = (name) => FLOORS.find((f) => f.meshName === name) ?? null;
export const getFloorsByBuilding = (building) => FLOORS.filter((f) => f.building === building);
