export enum VehicleType {
  CAR = 'CAR',
  RACE_CAR = 'RACE_CAR'
}

export enum SimulationMode {
  DISTANCE_DISPLACEMENT = 'DISTANCE_DISPLACEMENT',
  SPEED_VELOCITY = 'SPEED_VELOCITY'
}

export enum BuildingType {
  HOUSE = 'HOUSE',
  HOSPITAL = 'HOSPITAL',
  SCHOOL = 'SCHOOL',
  TOWER = 'TOWER', // Kept for legacy compatibility if needed
  FARM = 'FARM',
  SHOP = 'SHOP',
  FINISH = 'FINISH',
  CORNER = 'CORNER',
  START_GATE = 'START_GATE'
}

export interface Coordinates {
  x: number;
  y: number;
}

export interface NodePoint extends Coordinates {
  id: string;
  label: string;
  type: BuildingType;
  name: string;
  isFinishOption?: boolean;
}

export interface SegmentData {
  from: string;
  to: string;
  distance: number;
  time: number;
  velocity: number; // calculated as distance / time for the segment
}

export interface SimulationResult {
  mode: SimulationMode;
  timeTaken: number;
  distanceTraveled: number;
  displacement: number;
  finalDestination: string;
  averageSpeed: number;
  averageVelocity: number;
  pathBreakdown: SegmentData[];
  
  // Mode 2 Specifics
  carA?: { speed: number; time: number; finished: boolean; breakdown?: SegmentData[] };
  carB?: { speed: number; time: number; finished: boolean; breakdown?: SegmentData[] };
  winner?: string;
}

export interface VehicleConfig {
  id: string;
  type: VehicleType;
  name: string;
  color: string;
  // Physics Properties
  mass: number; // kg
  appliedForce: number; // N
  targetSpeed: number; // m/s (Mode 1 limit / Mode 2 max)
  currentSpeed: number;
  distanceTraveled: number;
  displacement: number;
  finished: boolean;
}

export interface GlobalPhysics {
  gridScale: number; // meters per square
  frictionCoeff: number; // µ
  timeScale: number; // 1x to 3x
}