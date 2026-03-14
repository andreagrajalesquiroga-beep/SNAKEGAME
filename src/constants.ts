import { LevelConfig } from './types';

export const LEVELS: LevelConfig[] = [
  {
    id: 1,
    name: "Neon Genesis",
    speed: 120,
    goal: 10,
    obstacles: [],
    colors: {
      snake: "#00f2ff",
      food: "#00ff88",
      bg: "#0a0a0a"
    }
  },
  {
    id: 2,
    name: "Crystal Maze",
    speed: 100,
    goal: 15,
    obstacles: [
      { position: { x: 10, y: 10 }, width: 2, height: 10 },
      { position: { x: 30, y: 10 }, width: 2, height: 10 }
    ],
    colors: {
      snake: "#7000ff",
      food: "#ff00c8",
      bg: "#0d0514"
    }
  },
  {
    id: 3,
    name: "Velocity Core",
    speed: 80,
    goal: 20,
    obstacles: [
      { position: { x: 5, y: 5 }, width: 30, height: 1 },
      { position: { x: 5, y: 35 }, width: 30, height: 1 }
    ],
    colors: {
      snake: "#ff3c3c",
      food: "#ffcc00",
      bg: "#140505"
    }
  },
  {
    id: 4,
    name: "Orbit Shift",
    speed: 70,
    goal: 25,
    obstacles: [
      { position: { x: 20, y: 10 }, width: 2, height: 2, isMoving: true, velocity: { x: 0.1, y: 0 } },
      { position: { x: 20, y: 30 }, width: 2, height: 2, isMoving: true, velocity: { x: -0.1, y: 0 } }
    ],
    colors: {
      snake: "#00ff88",
      food: "#00f2ff",
      bg: "#05140d"
    }
  },
  {
    id: 5,
    name: "Void Master",
    speed: 60,
    goal: 30,
    obstacles: [
      { position: { x: 10, y: 10 }, width: 5, height: 5 },
      { position: { x: 25, y: 10 }, width: 5, height: 5 },
      { position: { x: 10, y: 25 }, width: 5, height: 5 },
      { position: { x: 25, y: 25 }, width: 5, height: 5 }
    ],
    colors: {
      snake: "#ffffff",
      food: "#ff00c8",
      bg: "#000000"
    }
  }
];

export const GRID_SIZE = 40;
export const INITIAL_LIVES = 3;
