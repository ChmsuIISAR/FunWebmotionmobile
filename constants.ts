import { BuildingType, NodePoint } from './types';

export const GRID_COLS = 25; 
export const GRID_ROWS = 14; // Optimized for 16:9 landscape aspect ratio
export const DEFAULT_GRID_SCALE = 10; // 10 meters per square

// MODE 1 MAP: Snake Pattern A -> E
// Center X is 12.
export const NODES_MODE_1: NodePoint[] = [
  // A (Start)
  { id: 'A', label: 'A', x: 4, y: 3, type: BuildingType.HOUSE, name: 'Home' },
  
  // B (Top Right)
  { id: 'B', label: 'B', x: 20, y: 3, type: BuildingType.FARM, name: 'Farm', isFinishOption: true },

  // C (Bottom Right)
  { id: 'C', label: 'C', x: 20, y: 11, type: BuildingType.SHOP, name: 'Store', isFinishOption: true },

  // D (Bottom Center/Left)
  { id: 'D', label: 'D', x: 12, y: 11, type: BuildingType.HOSPITAL, name: 'Hospital', isFinishOption: true },

  // E (Bottom Far Left)
  { id: 'E', label: 'E', x: 4, y: 11, type: BuildingType.SCHOOL, name: 'School', isFinishOption: true },
];

// MODE 2 MAP: Same path structure for Speed/Velocity comparison
export const NODES_MODE_2: NodePoint[] = [
  { id: 'A', label: 'A', x: 4, y: 3, type: BuildingType.HOUSE, name: 'Home' },
  { id: 'B', label: 'B', x: 20, y: 3, type: BuildingType.FARM, name: 'Farm' },
  { id: 'C', label: 'C', x: 20, y: 11, type: BuildingType.SHOP, name: 'Store' },
  { id: 'D', label: 'D', x: 12, y: 11, type: BuildingType.HOSPITAL, name: 'Hospital' },
  { id: 'E', label: 'E', x: 4, y: 11, type: BuildingType.SCHOOL, name: 'School', isFinishOption: true },
];

export const BUILDING_IMAGES: Record<BuildingType, string> = {
  // REQUESTED URLS
  [BuildingType.HOUSE]: "https://cdn-icons-png.flaticon.com/128/1040/1040993.png",
  [BuildingType.FARM]: "https://cdn-icons-png.flaticon.com/128/4062/4062297.png",
  [BuildingType.SHOP]: "https://cdn-icons-png.flaticon.com/128/273/273177.png",
  [BuildingType.HOSPITAL]: "https://cdn-icons-png.flaticon.com/512/4320/4320371.png", 
  [BuildingType.SCHOOL]: "https://cdn-icons-png.flaticon.com/128/2766/2766468.png",
  
  // Utility
  [BuildingType.TOWER]: "https://cdn-icons-png.flaticon.com/128/1917/1917539.png", 
  [BuildingType.FINISH]: "https://cdn-icons-png.flaticon.com/128/4768/4768216.png",
  [BuildingType.START_GATE]: "https://cdn-icons-png.flaticon.com/128/2223/2223784.png",
  [BuildingType.CORNER]: ""
};

export const COLORS = {
  grid: '#94a3b8', // Slate 400 (Neutral)
  gridDark: '#334155', // Slate 700
  gridBackground: '#f1f5f9', // Slate 100
  gridBackgroundDark: '#0f172a', // Slate 900
  roadMode1: '#fbbf24', // Amber 400
  roadMode2: '#475569', // Slate 600 (Asphalt)
  displacement: '#ef4444', // Red 500
  text: '#ffffff',
  highlight: '#3b82f6'
};