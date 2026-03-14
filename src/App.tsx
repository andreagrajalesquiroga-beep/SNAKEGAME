import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, 
  Heart, 
  Zap, 
  Shield, 
  Clock, 
  Play, 
  RotateCcw, 
  ChevronRight,
  Pause,
  Volume2,
  VolumeX
} from 'lucide-react';
import { Point, PowerUpType, PowerUp, Particle, GameState } from './types';
import { LEVELS, GRID_SIZE, INITIAL_LIVES } from './constants';

const App: React.FC = () => {
  // Game State
  const [gameState, setGameState] = useState<'START' | 'PLAYING' | 'PAUSED' | 'GAMEOVER' | 'LEVEL_SELECT'>('START');
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(0);
  const [lives, setLives] = useState(INITIAL_LIVES);
  const [highScore, setHighScore] = useState(() => Number(localStorage.getItem('snake-highscore')) || 0);
  const [isMuted, setIsMuted] = useState(false);

  // Canvas Refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(null);
  const lastUpdateTimeRef = useRef<number>(0);

  // Snake State
  const snakeRef = useRef<Point[]>([{ x: 20, y: 20 }, { x: 20, y: 21 }, { x: 20, y: 22 }]);
  const directionRef = useRef<Point>({ x: 0, y: -1 });
  const nextDirectionRef = useRef<Point>({ x: 0, y: -1 });
  const foodRef = useRef<Point>({ x: 10, y: 10 });
  const powerUpsRef = useRef<PowerUp[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const activeEffectsRef = useRef<{ [key in PowerUpType]?: number }>({});
  const obstaclesRef = useRef(LEVELS[0].obstacles);

  // Audio Refs
  const audioContextRef = useRef<AudioContext | null>(null);

  const playSound = useCallback((frequency: number, type: OscillatorType = 'sine', duration: number = 0.1) => {
    if (isMuted) return;
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    const ctx = audioContextRef.current;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(frequency, ctx.currentTime);
    
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + duration);
  }, [isMuted]);

  /**
   * Initializes a level by resetting snake position, direction, and obstacles.
   */
  const initLevel = useCallback((levelIdx: number) => {
    const config = LEVELS[levelIdx];
    snakeRef.current = [{ x: 20, y: 20 }, { x: 20, y: 21 }, { x: 20, y: 22 }];
    directionRef.current = { x: 0, y: -1 };
    nextDirectionRef.current = { x: 0, y: -1 };
    obstaclesRef.current = config.obstacles.map(o => ({ ...o }));
    spawnFood();
    powerUpsRef.current = [];
    activeEffectsRef.current = {};
  }, []);

  /**
   * Spawns food at a random position not occupied by the snake or obstacles.
   */
  const spawnFood = () => {
    let newFood: Point;
    while (true) {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE)
      };
      // Check collision with snake
      const onSnake = snakeRef.current.some(p => p.x === newFood.x && p.y === newFood.y);
      // Check collision with obstacles
      const onObstacle = obstaclesRef.current.some(o => 
        newFood.x >= o.position.x && newFood.x < o.position.x + o.width &&
        newFood.y >= o.position.y && newFood.y < o.position.y + o.height
      );
      if (!onSnake && !onObstacle) break;
    }
    foodRef.current = newFood;
  };

  const spawnPowerUp = () => {
    if (Math.random() > 0.1) return; // 10% chance
    const types = [PowerUpType.SLOW_TIME, PowerUpType.SPEED_BOOST, PowerUpType.SHIELD, PowerUpType.EXTRA_LIFE];
    const type = types[Math.floor(Math.random() * types.length)];
    
    let pos: Point;
    while (true) {
      pos = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE)
      };
      const onSnake = snakeRef.current.some(p => p.x === pos.x && p.y === pos.y);
      if (!onSnake) break;
    }

    powerUpsRef.current.push({
      position: pos,
      type,
      expiresAt: Date.now() + 5000 // 5 seconds to pick up
    });
  };

  const createParticles = (x: number, y: number, color: string) => {
    for (let i = 0; i < 15; i++) {
      particlesRef.current.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 0.2,
        vy: (Math.random() - 0.5) * 0.2,
        life: 1.0,
        color
      });
    }
  };

  const handleGameOver = () => {
    setGameState('GAMEOVER');
    playSound(100, 'sawtooth', 0.5);
    if (score > highScore) {
      setHighScore(score);
      localStorage.setItem('snake-highscore', score.toString());
    }
  };

  /**
   * Main game loop update function.
   * Handles movement, collisions, and state updates.
   */
  const update = (time: number) => {
    if (gameState !== 'PLAYING') return;

    const config = LEVELS[level];
    let speed = config.speed;
    
    if (activeEffectsRef.current[PowerUpType.SLOW_TIME]) speed *= 1.5;
    if (activeEffectsRef.current[PowerUpType.SPEED_BOOST]) speed *= 0.6;

    if (time - lastUpdateTimeRef.current > speed) {
      lastUpdateTimeRef.current = time;
      
      directionRef.current = nextDirectionRef.current;
      const head = snakeRef.current[0];
      const newHead = {
        x: (head.x + directionRef.current.x + GRID_SIZE) % GRID_SIZE,
        y: (head.y + directionRef.current.y + GRID_SIZE) % GRID_SIZE
      };

      // Collision with self
      if (snakeRef.current.some(p => p.x === newHead.x && p.y === newHead.y)) {
        if (activeEffectsRef.current[PowerUpType.SHIELD]) {
          activeEffectsRef.current[PowerUpType.SHIELD] = 0;
          playSound(400, 'sine', 0.2);
        } else {
          setLives(prev => {
            if (prev <= 1) {
              handleGameOver();
              return 0;
            }
            initLevel(level);
            playSound(200, 'square', 0.3);
            return prev - 1;
          });
          return;
        }
      }

      // Collision with obstacles
      const hitObstacle = obstaclesRef.current.some(o => 
        newHead.x >= o.position.x && newHead.x < o.position.x + o.width &&
        newHead.y >= o.position.y && newHead.y < o.position.y + o.height
      );

      if (hitObstacle) {
        if (activeEffectsRef.current[PowerUpType.SHIELD]) {
          activeEffectsRef.current[PowerUpType.SHIELD] = 0;
          playSound(400, 'sine', 0.2);
        } else {
          setLives(prev => {
            if (prev <= 1) {
              handleGameOver();
              return 0;
            }
            initLevel(level);
            playSound(200, 'square', 0.3);
            return prev - 1;
          });
          return;
        }
      }

      // Eat food
      if (newHead.x === foodRef.current.x && newHead.y === foodRef.current.y) {
        setScore(prev => prev + 10);
        createParticles(newHead.x, newHead.y, config.colors.food);
        playSound(600 + Math.random() * 200);
        spawnFood();
        spawnPowerUp();
        
        // Check level up
        if (score + 10 >= config.goal && level < LEVELS.length - 1) {
          setLevel(prev => prev + 1);
          initLevel(level + 1);
          playSound(800, 'sine', 0.5);
        }
      } else {
        snakeRef.current.pop();
      }

      // Power-ups pickup
      powerUpsRef.current = powerUpsRef.current.filter(p => {
        if (p.position.x === newHead.x && p.position.y === newHead.y) {
          if (p.type === PowerUpType.EXTRA_LIFE) {
            setLives(l => l + 1);
          } else {
            activeEffectsRef.current[p.type] = Date.now() + 8000;
          }
          playSound(1000, 'triangle', 0.2);
          return false;
        }
        return p.expiresAt > Date.now();
      });

      snakeRef.current.unshift(newHead);

      // Update moving obstacles
      obstaclesRef.current.forEach(o => {
        if (o.isMoving && o.velocity) {
          o.position.x += o.velocity.x;
          o.position.y += o.velocity.y;
          if (o.position.x < 0 || o.position.x > GRID_SIZE - o.width) o.velocity.x *= -1;
          if (o.position.y < 0 || o.position.y > GRID_SIZE - o.height) o.velocity.y *= -1;
        }
      });
    }

    // Update particles
    particlesRef.current = particlesRef.current.filter(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.02;
      return p.life > 0;
    });

    draw();
    requestRef.current = requestAnimationFrame(update);
  };

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const config = LEVELS[level];
    const cellSize = canvas.width / GRID_SIZE;

    // Clear
    ctx.fillStyle = config.colors.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw Grid (Subtle)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= GRID_SIZE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cellSize, 0);
      ctx.lineTo(i * cellSize, canvas.height);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * cellSize);
      ctx.lineTo(canvas.width, i * cellSize);
      ctx.stroke();
    }

    // Draw Obstacles
    ctx.fillStyle = '#444';
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#000';
    obstaclesRef.current.forEach(o => {
      ctx.fillRect(o.position.x * cellSize, o.position.y * cellSize, o.width * cellSize, o.height * cellSize);
    });

    // Draw Power-ups
    powerUpsRef.current.forEach(p => {
      ctx.shadowBlur = 15;
      switch (p.type) {
        case PowerUpType.SLOW_TIME: ctx.fillStyle = '#00f2ff'; ctx.shadowColor = '#00f2ff'; break;
        case PowerUpType.SPEED_BOOST: ctx.fillStyle = '#ffcc00'; ctx.shadowColor = '#ffcc00'; break;
        case PowerUpType.SHIELD: ctx.fillStyle = '#7000ff'; ctx.shadowColor = '#7000ff'; break;
        case PowerUpType.EXTRA_LIFE: ctx.fillStyle = '#ff3c3c'; ctx.shadowColor = '#ff3c3c'; break;
      }
      ctx.beginPath();
      ctx.arc((p.position.x + 0.5) * cellSize, (p.position.y + 0.5) * cellSize, cellSize * 0.4, 0, Math.PI * 2);
      ctx.fill();
    });

    // Draw Food
    ctx.fillStyle = config.colors.food;
    ctx.shadowBlur = 20;
    ctx.shadowColor = config.colors.food;
    ctx.beginPath();
    ctx.arc((foodRef.current.x + 0.5) * cellSize, (foodRef.current.y + 0.5) * cellSize, cellSize * 0.4, 0, Math.PI * 2);
    ctx.fill();

    // Draw Snake
    ctx.shadowBlur = 15;
    ctx.shadowColor = config.colors.snake;
    snakeRef.current.forEach((p, i) => {
      const alpha = 1 - (i / snakeRef.current.length) * 0.6;
      ctx.fillStyle = config.colors.snake + Math.floor(alpha * 255).toString(16).padStart(2, '0');
      
      const size = cellSize * (0.9 - (i / snakeRef.current.length) * 0.3);
      const offset = (cellSize - size) / 2;
      
      ctx.fillRect(p.x * cellSize + offset, p.y * cellSize + offset, size, size);
      
      // Draw eyes on head
      if (i === 0) {
        ctx.fillStyle = 'white';
        ctx.shadowBlur = 0;
        const eyeSize = size * 0.2;
        ctx.fillRect(p.x * cellSize + cellSize * 0.3, p.y * cellSize + cellSize * 0.3, eyeSize, eyeSize);
        ctx.fillRect(p.x * cellSize + cellSize * 0.6, p.y * cellSize + cellSize * 0.3, eyeSize, eyeSize);
      }
    });

    // Draw Particles
    ctx.shadowBlur = 0;
    particlesRef.current.forEach(p => {
      ctx.fillStyle = p.color + Math.floor(p.life * 255).toString(16).padStart(2, '0');
      ctx.fillRect(p.x * cellSize, p.y * cellSize, cellSize * 0.2, cellSize * 0.2);
    });

    // Shield Effect
    if (activeEffectsRef.current[PowerUpType.SHIELD] && activeEffectsRef.current[PowerUpType.SHIELD]! > Date.now()) {
      const head = snakeRef.current[0];
      ctx.strokeStyle = '#7000ff';
      ctx.lineWidth = 2;
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#7000ff';
      ctx.beginPath();
      ctx.arc((head.x + 0.5) * cellSize, (head.y + 0.5) * cellSize, cellSize * 1.2, 0, Math.PI * 2);
      ctx.stroke();
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowUp': if (directionRef.current.y === 0) nextDirectionRef.current = { x: 0, y: -1 }; break;
        case 'ArrowDown': if (directionRef.current.y === 0) nextDirectionRef.current = { x: 0, y: 1 }; break;
        case 'ArrowLeft': if (directionRef.current.x === 0) nextDirectionRef.current = { x: -1, y: 0 }; break;
        case 'ArrowRight': if (directionRef.current.x === 0) nextDirectionRef.current = { x: 1, y: 0 }; break;
        case 'p': setGameState(prev => prev === 'PLAYING' ? 'PAUSED' : prev === 'PAUSED' ? 'PLAYING' : prev); break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState]);

  useEffect(() => {
    if (gameState === 'PLAYING') {
      requestRef.current = requestAnimationFrame(update);
    } else {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [gameState, level]);

  const startGame = (startLevel: number = 0) => {
    setLevel(startLevel);
    setScore(0);
    setLives(INITIAL_LIVES);
    initLevel(startLevel);
    setGameState('PLAYING');
    playSound(440, 'sine', 0.2);
  };

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center p-4 font-sans selection:bg-cyan-500/30">
      {/* HUD */}
      <AnimatePresence>
        {gameState === 'PLAYING' || gameState === 'PAUSED' ? (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-0 left-0 right-0 p-6 flex justify-between items-center z-50 pointer-events-none"
          >
            <div className="flex gap-8">
              <div className="flex flex-col">
                <span className="text-[10px] uppercase tracking-widest text-white/40 font-display">Score</span>
                <span className="text-2xl font-bold font-display neon-text tabular-nums">{score}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] uppercase tracking-widest text-white/40 font-display">Level</span>
                <span className="text-2xl font-bold font-display text-white/90">{LEVELS[level].name}</span>
              </div>
            </div>

            <div className="flex items-center gap-6">
              <div className="flex gap-1">
                {[...Array(INITIAL_LIVES + 2)].map((_, i) => (
                  <Heart 
                    key={i} 
                    size={18} 
                    className={`transition-all duration-300 ${i < lives ? 'text-rose-500 fill-rose-500' : 'text-white/10'}`}
                  />
                ))}
              </div>
              <button 
                onClick={() => setGameState(gameState === 'PLAYING' ? 'PAUSED' : 'PLAYING')}
                className="pointer-events-auto p-2 hover:bg-white/10 rounded-full transition-colors"
              >
                {gameState === 'PAUSED' ? <Play size={24} /> : <Pause size={24} />}
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Active Effects HUD */}
      <div className="fixed bottom-10 left-10 flex flex-col gap-4">
        {Object.entries(activeEffectsRef.current).map(([type, expiry]) => {
          const expiryTime = expiry as number;
          if (!expiryTime || expiryTime < Date.now()) return null;
          const Icon = type === PowerUpType.SLOW_TIME ? Clock : type === PowerUpType.SPEED_BOOST ? Zap : Shield;
          const color = type === PowerUpType.SLOW_TIME ? 'text-cyan-400' : type === PowerUpType.SPEED_BOOST ? 'text-yellow-400' : 'text-purple-400';
          return (
            <motion.div 
              key={type}
              initial={{ x: -50, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              className={`flex items-center gap-3 bg-white/5 backdrop-blur-md border border-white/10 p-3 rounded-xl ${color}`}
            >
              <Icon size={20} />
              <div className="h-1 w-24 bg-white/10 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: '100%' }}
                  animate={{ width: '0%' }}
                  transition={{ duration: (expiryTime - Date.now()) / 1000, ease: 'linear' }}
                  className="h-full bg-current"
                />
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Game Canvas Container */}
      <div className="relative group">
        <canvas 
          ref={canvasRef} 
          width={800} 
          height={800}
          className={`max-w-full aspect-square rounded-2xl border border-white/10 shadow-2xl transition-all duration-500 ${gameState !== 'PLAYING' ? 'blur-sm scale-95 opacity-50' : 'scale-100 opacity-100'}`}
        />

        {/* Overlays */}
        <AnimatePresence mode="wait">
          {gameState === 'START' && (
            <motion.div 
              key="start"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.1 }}
              className="absolute inset-0 flex flex-col items-center justify-center text-center p-8 z-40"
            >
              <h1 className="text-7xl font-bold font-display mb-2 tracking-tighter neon-text">NEON SNAKE</h1>
              <p className="text-white/40 mb-12 font-display tracking-widest uppercase text-xs">Evolution Protocol v2.0</p>
              
              <div className="flex flex-col gap-4 w-64">
                <button 
                  onClick={() => startGame(0)}
                  className="group relative flex items-center justify-center gap-3 bg-white text-black font-bold py-4 rounded-xl hover:bg-cyan-400 transition-all duration-300"
                >
                  <Play size={20} fill="currentColor" />
                  START MISSION
                  <div className="absolute -inset-1 bg-cyan-400/20 blur-xl opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
                <button 
                  onClick={() => setGameState('LEVEL_SELECT')}
                  className="flex items-center justify-center gap-3 bg-white/5 border border-white/10 py-4 rounded-xl hover:bg-white/10 transition-all"
                >
                  LEVEL SELECT
                </button>
              </div>

              <div className="mt-12 flex items-center gap-8 text-white/30 text-sm">
                <div className="flex items-center gap-2">
                  <Trophy size={16} />
                  <span>BEST: {highScore}</span>
                </div>
                <button onClick={() => setIsMuted(!isMuted)}>
                  {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
                </button>
              </div>
            </motion.div>
          )}

          {gameState === 'LEVEL_SELECT' && (
            <motion.div 
              key="level-select"
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -50 }}
              className="absolute inset-0 flex flex-col items-center justify-center p-8 z-40 bg-black/80 backdrop-blur-xl"
            >
              <h2 className="text-3xl font-bold font-display mb-8 tracking-tight">SELECT SECTOR</h2>
              <div className="grid grid-cols-1 gap-3 w-full max-w-md">
                {LEVELS.map((l, i) => (
                  <button
                    key={l.id}
                    onClick={() => startGame(i)}
                    className="group flex items-center justify-between p-4 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 hover:border-white/30 transition-all"
                  >
                    <div className="flex items-center gap-4">
                      <span className="text-white/20 font-mono">0{l.id}</span>
                      <div className="text-left">
                        <div className="font-bold">{l.name}</div>
                        <div className="text-[10px] text-white/40 uppercase tracking-widest">Goal: {l.goal} points</div>
                      </div>
                    </div>
                    <ChevronRight size={20} className="text-white/20 group-hover:text-white group-hover:translate-x-1 transition-all" />
                  </button>
                ))}
              </div>
              <button 
                onClick={() => setGameState('START')}
                className="mt-8 text-white/40 hover:text-white transition-colors"
              >
                BACK TO MENU
              </button>
            </motion.div>
          )}

          {gameState === 'PAUSED' && (
            <motion.div 
              key="paused"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="absolute inset-0 flex flex-col items-center justify-center z-40"
            >
              <h2 className="text-5xl font-bold font-display mb-8 tracking-tight">PAUSED</h2>
              <button 
                onClick={() => setGameState('PLAYING')}
                className="bg-white text-black font-bold px-12 py-4 rounded-xl hover:bg-cyan-400 transition-all"
              >
                RESUME
              </button>
            </motion.div>
          )}

          {gameState === 'GAMEOVER' && (
            <motion.div 
              key="gameover"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="absolute inset-0 flex flex-col items-center justify-center text-center p-8 z-40"
            >
              <h2 className="text-6xl font-bold font-display mb-2 text-rose-500 tracking-tighter">MISSION FAILED</h2>
              <p className="text-white/40 mb-12 font-display tracking-widest uppercase text-xs">System Critical Error</p>
              
              <div className="bg-white/5 border border-white/10 p-8 rounded-2xl mb-12 w-64">
                <div className="text-[10px] uppercase tracking-widest text-white/40 mb-1">Final Score</div>
                <div className="text-4xl font-bold font-display mb-4">{score}</div>
                <div className="h-px bg-white/10 mb-4" />
                <div className="text-[10px] uppercase tracking-widest text-white/40 mb-1">Best Sector</div>
                <div className="text-xl font-bold font-display">{LEVELS[level].name}</div>
              </div>

              <div className="flex flex-col gap-4 w-64">
                <button 
                  onClick={() => startGame(0)}
                  className="flex items-center justify-center gap-3 bg-white text-black font-bold py-4 rounded-xl hover:bg-cyan-400 transition-all"
                >
                  <RotateCcw size={20} />
                  RETRY MISSION
                </button>
                <button 
                  onClick={() => setGameState('START')}
                  className="text-white/40 hover:text-white transition-colors"
                >
                  MAIN MENU
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Controls Help */}
      <div className="mt-12 flex gap-12 text-white/20 text-[10px] uppercase tracking-[0.2em] font-display">
        <div className="flex items-center gap-3">
          <div className="flex gap-1">
            <div className="w-6 h-6 border border-white/20 rounded flex items-center justify-center">↑</div>
            <div className="w-6 h-6 border border-white/20 rounded flex items-center justify-center">↓</div>
            <div className="w-6 h-6 border border-white/20 rounded flex items-center justify-center">←</div>
            <div className="w-6 h-6 border border-white/20 rounded flex items-center justify-center">→</div>
          </div>
          <span>Navigate</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-6 h-6 border border-white/20 rounded flex items-center justify-center">P</div>
          <span>Pause</span>
        </div>
      </div>

      {/* Mobile Controls (Overlay) */}
      {gameState === 'PLAYING' && (
        <div className="fixed bottom-10 right-10 grid grid-cols-3 gap-2 md:hidden">
          <div />
          <button 
            className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center active:bg-white/30"
            onPointerDown={() => { if (directionRef.current.y === 0) nextDirectionRef.current = { x: 0, y: -1 }; }}
          >
            ↑
          </button>
          <div />
          <button 
            className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center active:bg-white/30"
            onPointerDown={() => { if (directionRef.current.x === 0) nextDirectionRef.current = { x: -1, y: 0 }; }}
          >
            ←
          </button>
          <button 
            className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center active:bg-white/30"
            onPointerDown={() => { if (directionRef.current.y === 0) nextDirectionRef.current = { x: 0, y: 1 }; }}
          >
            ↓
          </button>
          <button 
            className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center active:bg-white/30"
            onPointerDown={() => { if (directionRef.current.x === 0) nextDirectionRef.current = { x: 1, y: 0 }; }}
          >
            →
          </button>
        </div>
      )}
    </div>
  );
};

export default App;
