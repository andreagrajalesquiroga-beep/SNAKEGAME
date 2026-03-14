export type Point = { x: number; y: number };

export enum PowerUpType {
  SLOW_TIME = 'SLOW_TIME',
  SPEED_BOOST = 'SPEED_BOOST',
  SHIELD = 'SHIELD',
  EXTRA_LIFE = 'EXTRA_LIFE'
}

export interface PowerUp {
  position: Point;
  type: PowerUpType;
  expiresAt: number;
}

export interface Obstacle {
  position: Point;
  width: number;
  height: number;
  isMoving?: boolean;
  velocity?: Point;
}

export interface LevelConfig {
  id: number;
  name: string;
  speed: number;
  goal: number;
  obstacles: Obstacle[];
  colors: {
    snake: string;
    food: string;
    bg: string;
  };
}

export interface GameState {
  snake: Point[];
  direction: Point;
  nextDirection: Point;
  food: Point;
  score: number;
  level: number;
  lives: number;
  isGameOver: boolean;
  isPaused: boolean;
  powerUps: PowerUp[];
  activeEffects: { [key in PowerUpType]?: number };
  particles: Particle[];
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}
