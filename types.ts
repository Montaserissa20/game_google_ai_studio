export enum ShapeType {
  CIRCLE = 'CIRCLE',
  SQUARE = 'SQUARE',
  TRIANGLE = 'TRIANGLE',
  STAR = 'STAR',
  HEART = 'HEART'
}

export enum GameMode {
  SHAPE_MATCH = 'SHAPE_MATCH',
  MEMORY = 'MEMORY',
  DRAWING = 'DRAWING',
  ANIMAL_FEED = 'ANIMAL_FEED'
}

export interface PuzzlePiece {
  id: string;
  // For Shape Match
  type?: ShapeType; 
  // For Animal Feed / Memory
  content?: string; // Emoji
  color: string;
  x: number;
  y: number;
  isPlaced: boolean;
  targetX: number;
  targetY: number;
  rotation: number;
  // For Memory
  isFlipped?: boolean;
  isMatched?: boolean;
}

export interface LevelConfig {
  levelNumber: number;
  mode: GameMode;
  title: string;
  spokenInstruction: string; // New field for TTS
  pieceCount?: number;
  // Mode specific
  shapes?: ShapeType[];
  pairs?: string[];
  drawPrompt?: string;
  feedPairs?: { animal: string; food: string }[];
}

export enum GameState {
  MENU = 'MENU',
  PLAYING = 'PLAYING',
  WON = 'WON'
}

export interface AudioConfig {
  sampleRate: number;
}