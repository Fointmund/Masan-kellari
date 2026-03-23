/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Compass, 
  Shield, 
  Sword, 
  Coffee, 
  Beer, 
  Backpack, 
  MessageSquare, 
  ChevronUp, 
  ChevronDown, 
  ChevronLeft, 
  ChevronRight,
  RotateCcw,
  Skull,
  Trophy,
  Zap
} from 'lucide-react';

// --- Game Constants & Types ---

type Direction = 'N' | 'E' | 'S' | 'W';

interface Position {
  x: number;
  y: number;
}

interface Item {
  id: string;
  name: string;
  description: string;
  type: 'health' | 'mana' | 'weapon' | 'treasure' | 'misc';
  value: number;
}

interface Enemy {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  attack: number;
  type: 'goblin' | 'skeleton' | 'troll';
  x: number;
  y: number;
}

const MAP_SIZE = 10;
const INITIAL_HP = 100;
const INITIAL_MANA = 50;

// 0: Empty, 1: Wall, 2: Door (Locked), 3: Exit/Goal
const DUNGEON_MAP = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  [1, 0, 1, 0, 1, 0, 1, 1, 0, 1],
  [1, 0, 1, 0, 0, 0, 0, 1, 0, 1],
  [1, 0, 1, 1, 1, 1, 0, 1, 0, 1],
  [1, 0, 0, 0, 0, 1, 0, 0, 0, 1],
  [1, 1, 1, 1, 0, 1, 1, 1, 0, 1],
  [1, 0, 0, 0, 0, 0, 0, 1, 0, 1],
  [1, 0, 1, 1, 1, 1, 0, 0, 3, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
];

const ITEMS: Record<string, Item> = {
  'kahvi': { id: 'kahvi', name: 'Kahvi', description: 'Hot Finnish coffee. Restores 30 HP.', type: 'health', value: 30 },
  'pontikkaa': { id: 'pontikkaa', name: 'Pontikkaa', description: 'Suspiciously clear moonshine. Restores 25 Känni.', type: 'mana', value: 25 },
  'rye_bread': { id: 'rye_bread', name: 'Dry Rye Bread', description: 'Hard as a rock. Restores 10 HP.', type: 'health', value: 10 },
  'rusty_knife': { id: 'rusty_knife', name: 'Rusty Knife', description: 'Better than nothing. +5 Attack.', type: 'weapon', value: 5 },
  'lucky_sock': { id: 'lucky_sock', name: 'Lucky Sock', description: 'Smells like grandma\'s attic. +2 Luck (maybe).', type: 'misc', value: 0 },
  'golden_bucket': { id: 'golden_bucket', name: 'Masa\'s Golden Bucket', description: 'The ultimate prize! It shines with Finnish glory.', type: 'treasure', value: 0 },
};

const ENEMY_TEMPLATES = {
  goblin: { name: 'Cellar Goblin', hp: 30, attack: 8, type: 'goblin' },
  skeleton: { name: 'Sauna Skeleton', hp: 50, attack: 12, type: 'skeleton' },
  troll: { name: 'Tax Troll', hp: 80, attack: 15, type: 'troll' },
};

// --- Helper Functions ---

const getNextPos = (pos: Position, dir: Direction): Position => {
  switch (dir) {
    case 'N': return { x: pos.x, y: pos.y - 1 };
    case 'E': return { x: pos.x + 1, y: pos.y };
    case 'S': return { x: pos.x, y: pos.y + 1 };
    case 'W': return { x: pos.x - 1, y: pos.y };
  }
};

const getBackPos = (pos: Position, dir: Direction): Position => {
  switch (dir) {
    case 'N': return { x: pos.x, y: pos.y + 1 };
    case 'E': return { x: pos.x - 1, y: pos.y };
    case 'S': return { x: pos.x, y: pos.y - 1 };
    case 'W': return { x: pos.x + 1, y: pos.y };
  }
};

const rotateLeft = (dir: Direction): Direction => {
  const dirs: Direction[] = ['N', 'E', 'S', 'W'];
  const idx = dirs.indexOf(dir);
  return dirs[(idx + 3) % 4];
};

const rotateRight = (dir: Direction): Direction => {
  const dirs: Direction[] = ['N', 'E', 'S', 'W'];
  const idx = dirs.indexOf(dir);
  return dirs[(idx + 1) % 4];
};

// --- Main Component ---

export default function App() {
  // Game State
  const [gameState, setGameState] = useState<'start' | 'playing' | 'gameover' | 'win'>('start');
  const [pos, setPos] = useState<Position>({ x: 1, y: 1 });
  const [dir, setDir] = useState<Direction>('E');
  const [hp, setHp] = useState(INITIAL_HP);
  const [mana, setMana] = useState(INITIAL_MANA);
  const [inventory, setInventory] = useState<Item[]>([]);
  const [enemies, setEnemies] = useState<Enemy[]>([]);
  const [messages, setMessages] = useState<string[]>(['Welcome to Masan kellari!', 'Find the Golden Bucket to win.']);
  const [isShaking, setIsShaking] = useState(false);
  const [attackCooldown, setAttackCooldown] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Initialize Game
  const startGame = () => {
    setPos({ x: 1, y: 1 });
    setDir('E');
    setHp(INITIAL_HP);
    setMana(INITIAL_MANA);
    setInventory([ITEMS['rusty_knife']]);
    setGameState('playing');
    setMessages(['You step into the dark cellar...', 'The air smells of tar and bad decisions.']);
    
    // Spawn enemies
    const initialEnemies: Enemy[] = [
      { ...ENEMY_TEMPLATES.goblin, id: 'g1', x: 3, y: 1, maxHp: 30 } as Enemy,
      { ...ENEMY_TEMPLATES.goblin, id: 'g2', x: 1, y: 5, maxHp: 30 } as Enemy,
      { ...ENEMY_TEMPLATES.skeleton, id: 's1', x: 6, y: 1, maxHp: 50 } as Enemy,
      { ...ENEMY_TEMPLATES.skeleton, id: 's2', x: 8, y: 5, maxHp: 50 } as Enemy,
      { ...ENEMY_TEMPLATES.troll, id: 't1', x: 6, y: 8, maxHp: 80 } as Enemy,
    ];
    setEnemies(initialEnemies);
  };

  const addMessage = (msg: string) => {
    setMessages(prev => [msg, ...prev].slice(0, 10));
  };

  const triggerShake = () => {
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 200);
  };

  // Movement Logic
  const move = (forward: boolean) => {
    if (gameState !== 'playing') return;
    const next = forward ? getNextPos(pos, dir) : getBackPos(pos, dir);
    
    // Check bounds & walls
    if (next.x < 0 || next.x >= MAP_SIZE || next.y < 0 || next.y >= MAP_SIZE) return;
    if (DUNGEON_MAP[next.y][next.x] === 1) {
      addMessage("You bump into a cold stone wall. Ouch.");
      return;
    }

    // Check enemies
    const enemyAtPos = enemies.find(e => e.x === next.x && e.y === next.y);
    if (enemyAtPos) {
      addMessage(`The ${enemyAtPos.name} blocks your path!`);
      return;
    }

    // Check Victory
    if (DUNGEON_MAP[next.y][next.x] === 3) {
      if (inventory.some(i => i.id === 'golden_bucket')) {
        setGameState('win');
      } else {
        addMessage("The exit is locked. You need Masa's Golden Bucket!");
      }
      return;
    }

    setPos(next);
    
    // Random events
    if (Math.random() < 0.1) {
      const flavor = [
        "You hear unsettling accordion noises.",
        "A rat scurries past your feet.",
        "The ceiling drips something sticky.",
        "You feel moderately heroic.",
        "A draft of cold air chills your bones."
      ];
      addMessage(flavor[Math.floor(Math.random() * flavor.length)]);
    }

    // Random item find
    if (Math.random() < 0.05) {
      const possibleItems = ['kahvi', 'pontikkaa', 'rye_bread', 'lucky_sock'];
      const itemKey = possibleItems[Math.floor(Math.random() * possibleItems.length)];
      const item = ITEMS[itemKey];
      if (inventory.length < 6) {
        setInventory(prev => [...prev, item]);
        addMessage(`You found a ${item.name}! ${item.description}`);
      }
    }

    // Special item: Golden Bucket
    if (next.x === 6 && next.y === 5 && !inventory.some(i => i.id === 'golden_bucket')) {
      setInventory(prev => [...prev, ITEMS['golden_bucket']]);
      addMessage("GLORY! You found Masa's Golden Bucket hidden behind a stack of firewood!");
    }
  };

  const turn = (left: boolean) => {
    if (gameState !== 'playing') return;
    setDir(prev => left ? rotateLeft(prev) : rotateRight(prev));
  };

  // Combat Logic
  const attack = () => {
    if (gameState !== 'playing' || attackCooldown) return;
    
    const targetPos = getNextPos(pos, dir);
    const enemy = enemies.find(e => e.x === targetPos.x && e.y === targetPos.y);
    
    if (enemy) {
      setAttackCooldown(true);
      setTimeout(() => setAttackCooldown(false), 500);

      const weaponBonus = inventory.find(i => i.type === 'weapon')?.value || 0;
      const damage = 10 + weaponBonus + Math.floor(Math.random() * 10);
      
      const updatedEnemies = enemies.map(e => {
        if (e.id === enemy.id) {
          const newHp = Math.max(0, e.hp - damage);
          return { ...e, hp: newHp };
        }
        return e;
      }).filter(e => e.hp > 0);

      addMessage(`You hit the ${enemy.name} for ${damage} damage!`);
      if (enemy.hp - damage <= 0) {
        addMessage(`The ${enemy.name} collapses into a heap of disappointment.`);
      }
      setEnemies(updatedEnemies);
    } else {
      addMessage("You swing at the empty air. It doesn't seem impressed.");
    }
  };

  const castSpell = () => {
    if (gameState !== 'playing' || attackCooldown) return;
    if (mana < 15) {
      addMessage("You don't have enough Känni to cast a spell! Drink some pontikkaa.");
      return;
    }

    const targetPos = getNextPos(pos, dir);
    const enemy = enemies.find(e => e.x === targetPos.x && e.y === targetPos.y);

    setMana(prev => prev - 15);
    setAttackCooldown(true);
    setTimeout(() => setAttackCooldown(false), 800);

    if (enemy) {
      const damage = 25 + Math.floor(Math.random() * 15);
      const updatedEnemies = enemies.map(e => {
        if (e.id === enemy.id) {
          const newHp = Math.max(0, e.hp - damage);
          return { ...e, hp: newHp };
        }
        return e;
      }).filter(e => e.hp > 0);

      addMessage(`You cast a fiery belch at the ${enemy.name} for ${damage} damage!`);
      if (enemy.hp - damage <= 0) {
        addMessage(`The ${enemy.name} is vaporized by your heroic breath.`);
      }
      setEnemies(updatedEnemies);
      triggerShake();
    } else {
      addMessage("You cast a spell at nothing. The walls look slightly more toasted.");
    }
  };

  // Enemy Turn Logic (Simple)
  useEffect(() => {
    if (gameState !== 'playing') return;

    const enemyInterval = setInterval(() => {
      setEnemies(prevEnemies => {
        return prevEnemies.map(enemy => {
          // If adjacent to player, attack
          const dx = Math.abs(enemy.x - pos.x);
          const dy = Math.abs(enemy.y - pos.y);
          
          if ((dx === 1 && dy === 0) || (dx === 0 && dy === 1)) {
            const damage = enemy.attack + Math.floor(Math.random() * 5);
            setHp(prevHp => {
              const newHp = Math.max(0, prevHp - damage);
              if (newHp === 0) setGameState('gameover');
              return newHp;
            });
            addMessage(`The ${enemy.name} hits you for ${damage} damage!`);
            triggerShake();
            return enemy;
          }

          // Otherwise, maybe move towards player
          if (Math.random() < 0.3) {
            let nx = enemy.x;
            let ny = enemy.y;
            if (enemy.x < pos.x) nx++;
            else if (enemy.x > pos.x) nx--;
            else if (enemy.y < pos.y) ny++;
            else if (enemy.y > pos.y) ny--;

            // Check if move is valid
            if (DUNGEON_MAP[ny][nx] === 0 && !prevEnemies.some(e => e.id !== enemy.id && e.x === nx && e.y === ny) && (nx !== pos.x || ny !== pos.y)) {
              return { ...enemy, x: nx, y: ny };
            }
          }
          return enemy;
        });
      });
    }, 2000);

    return () => clearInterval(enemyInterval);
  }, [gameState, pos]);

  // Use Item
  const useItem = (index: number) => {
    const item = inventory[index];
    if (!item) return;

    if (item.type === 'health') {
      setHp(prev => Math.min(INITIAL_HP, prev + item.value));
      addMessage(`You consume ${item.name}. You feel better.`);
    } else if (item.type === 'mana') {
      setMana(prev => Math.min(INITIAL_MANA, prev + item.value));
      addMessage(`You drink ${item.name}. Your känni surges!`);
    } else if (item.type === 'weapon') {
      addMessage(`You are already holding the ${item.name}. It feels sharp.`);
      return;
    } else {
      addMessage(`The ${item.name} is nice, but you don't know what to do with it.`);
      return;
    }

    setInventory(prev => prev.filter((_, i) => i !== index));
  };

  // Rendering Logic (Pseudo-3D)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Simple Raycasting/Grid visualization
      // We'll draw 3 steps ahead
      for (let d = 3; d >= 0; d--) {
        const checkPos = { x: pos.x, y: pos.y };
        if (dir === 'N') checkPos.y -= d;
        if (dir === 'S') checkPos.y += d;
        if (dir === 'E') checkPos.x += d;
        if (dir === 'W') checkPos.x -= d;

        if (checkPos.x < 0 || checkPos.x >= MAP_SIZE || checkPos.y < 0 || checkPos.y >= MAP_SIZE) continue;

        const cell = DUNGEON_MAP[checkPos.y][checkPos.x];
        const scale = 1 / (d + 1);
        const w = canvas.width * scale;
        const h = canvas.height * scale;
        const x = (canvas.width - w) / 2;
        const y = (canvas.height - h) / 2;

        // Draw Walls
        if (cell === 1) {
          ctx.strokeStyle = '#444';
          ctx.lineWidth = 2;
          ctx.strokeRect(x, y, w, h);
          ctx.fillStyle = `rgba(40, 40, 40, ${1 - d * 0.25})`;
          ctx.fillRect(x, y, w, h);
          
          // Perspective lines for side walls
          if (d > 0) {
             // This is a very simplified "dungeon" renderer
             // Real raycasting would be better but this fits the "retro" feel
          }
        }

        // Draw Side Walls (simplified)
        const leftPos = { ...checkPos };
        const rightPos = { ...checkPos };
        if (dir === 'N' || dir === 'S') { leftPos.x--; rightPos.x++; }
        else { leftPos.y--; rightPos.y++; }

        const drawSide = (sidePos: Position, isLeft: boolean) => {
          if (sidePos.x < 0 || sidePos.x >= MAP_SIZE || sidePos.y < 0 || sidePos.y >= MAP_SIZE || DUNGEON_MAP[sidePos.y][sidePos.x] === 1) {
            ctx.fillStyle = `rgba(30, 30, 30, ${1 - d * 0.25})`;
            const sideW = canvas.width * (1 / (d + 1)) - canvas.width * (1 / (d + 2));
            // Trapezoid for side wall
            ctx.beginPath();
            if (isLeft) {
              ctx.moveTo(x, y);
              ctx.lineTo(x - sideW, y - (h * 0.2));
              ctx.lineTo(x - sideW, y + h + (h * 0.2));
              ctx.lineTo(x, y + h);
            } else {
              ctx.moveTo(x + w, y);
              ctx.lineTo(x + w + sideW, y - (h * 0.2));
              ctx.lineTo(x + w + sideW, y + h + (h * 0.2));
              ctx.lineTo(x + w, y + h);
            }
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        };
        drawSide(leftPos, true);
        drawSide(rightPos, false);

        // Draw Enemy if present
        const enemy = enemies.find(e => e.x === checkPos.x && e.y === checkPos.y);
        if (enemy) {
          const enemySize = h * 0.6;
          const ex = x + (w - enemySize) / 2;
          const ey = y + (h - enemySize) / 2 + (h * 0.1);
          
          ctx.fillStyle = enemy.type === 'troll' ? '#4a4' : enemy.type === 'skeleton' ? '#eee' : '#a44';
          ctx.fillRect(ex, ey, enemySize, enemySize);
          ctx.strokeStyle = '#000';
          ctx.strokeRect(ex, ey, enemySize, enemySize);
          
          // Simple face
          ctx.fillStyle = '#000';
          ctx.fillRect(ex + enemySize * 0.2, ey + enemySize * 0.2, enemySize * 0.1, enemySize * 0.1);
          ctx.fillRect(ex + enemySize * 0.7, ey + enemySize * 0.2, enemySize * 0.1, enemySize * 0.1);
          ctx.fillRect(ex + enemySize * 0.3, ey + enemySize * 0.6, enemySize * 0.4, enemySize * 0.1);
          
          // HP Bar
          ctx.fillStyle = '#f00';
          ctx.fillRect(ex, ey - 10, enemySize, 5);
          ctx.fillStyle = '#0f0';
          ctx.fillRect(ex, ey - 10, enemySize * (enemy.hp / enemy.maxHp), 5);
        }

        // Draw Exit
        if (cell === 3) {
          ctx.fillStyle = '#ff0';
          ctx.globalAlpha = 0.5;
          ctx.fillRect(x + w * 0.2, y + h * 0.2, w * 0.6, h * 0.6);
          ctx.globalAlpha = 1.0;
          ctx.strokeStyle = '#fff';
          ctx.strokeRect(x + w * 0.2, y + h * 0.2, w * 0.6, h * 0.6);
        }
      }
    };

    draw();
  }, [pos, dir, enemies, gameState]);

  // Keyboard Controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'playing') return;
      switch (e.key) {
        case 'ArrowUp': case 'w': move(true); break;
        case 'ArrowDown': case 's': move(false); break;
        case 'ArrowLeft': case 'a': turn(true); break;
        case 'ArrowRight': case 'd': turn(false); break;
        case ' ': attack(); break;
        case 'f': case 'F': castSpell(); break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, pos, dir, enemies, inventory]);

  // --- UI Components ---

  if (gameState === 'start') {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-black text-white text-center">
        <h1 className="text-6xl font-bold mb-2 text-yellow-500 tracking-tighter">MASAN KELLARI</h1>
        <p className="text-xl mb-8 italic text-gray-400">The Quest for Pontikkaa</p>
        <div className="pixel-border p-8 max-w-md bg-zinc-900">
          <p className="mb-4">Masa has lost his Golden Bucket in the deep, dark cellar. It is guarded by tax trolls and sauna skeletons.</p>
          <p className="mb-6">You must find the bucket and reach the exit. Drink coffee to survive. Drink moonshine to... feel heroic.</p>
          <button onClick={startGame} className="retro-button text-2xl w-full">START QUEST</button>
        </div>
        <p className="mt-8 text-xs text-gray-600">Inspired by 1980s dungeon crawlers. No build step required.</p>
      </div>
    );
  }

  if (gameState === 'gameover' || gameState === 'win') {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-black text-white text-center">
        {gameState === 'win' ? (
          <>
            <Trophy size={100} className="text-yellow-500 mb-4" />
            <h1 className="text-6xl font-bold mb-2 text-yellow-500">VICTORY!</h1>
            <p className="text-xl mb-8">You found the Golden Bucket and escaped the cellar!</p>
            <p className="mb-8 italic">"Masa will be so proud. Or at least he'll stop crying."</p>
          </>
        ) : (
          <>
            <Skull size={100} className="text-red-500 mb-4" />
            <h1 className="text-6xl font-bold mb-2 text-red-500">GAME OVER</h1>
            <p className="text-xl mb-8">The cellar has claimed another soul.</p>
            <p className="mb-8 italic">"At least the coffee was good."</p>
          </>
        )}
        <button onClick={startGame} className="retro-button text-2xl flex items-center gap-2">
          <RotateCcw /> TRY AGAIN
        </button>
      </div>
    );
  }

  return (
    <div className={`flex flex-col h-screen bg-zinc-950 text-zinc-200 p-2 md:p-4 gap-4 ${isShaking ? 'shake' : ''}`}>
      {/* Header */}
      <div className="flex justify-between items-center border-b-2 border-zinc-800 pb-2">
        <h1 className="text-2xl font-bold text-yellow-500">MASAN KELLARI</h1>
        <div className="flex gap-4 text-sm">
          <div className="flex items-center gap-1"><Compass size={16} /> {dir} ({pos.x}, {pos.y})</div>
        </div>
      </div>

      <div className="flex flex-col md:flex-row flex-1 gap-4 overflow-hidden">
        {/* Left Column: Viewport & Controls */}
        <div className="flex-1 flex flex-col gap-4">
          <div className="viewport-container pixel-border">
            <canvas 
              ref={canvasRef} 
              width={640} 
              height={480} 
              className="w-full h-full object-contain"
            />
            <div className="scanline" />
          </div>

          {/* On-screen Controls */}
          <div className="grid grid-cols-3 gap-2 max-w-[300px] mx-auto">
            <button onClick={castSpell} className="retro-button p-4 bg-blue-900/50" title="Cast Spell (F)"><Zap /></button>
            <button onClick={() => move(true)} className="retro-button p-4"><ChevronUp /></button>
            <div />
            <button onClick={() => turn(true)} className="retro-button p-4"><ChevronLeft /></button>
            <button onClick={attack} className="retro-button p-4 bg-red-900/50" title="Attack (Space)"><Sword /></button>
            <button onClick={() => turn(false)} className="retro-button p-4"><ChevronRight /></button>
            <div />
            <button onClick={() => move(false)} className="retro-button p-4"><ChevronDown /></button>
            <div />
          </div>
        </div>

        {/* Right Column: Stats, Inventory, Log */}
        <div className="w-full md:w-80 flex flex-col gap-4 overflow-hidden">
          {/* Stats */}
          <div className="pixel-border p-4 bg-zinc-900">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2"><Coffee className="text-red-500" /> HP</div>
              <div className="font-bold">{hp} / {INITIAL_HP}</div>
            </div>
            <div className="w-full bg-zinc-800 h-4 mb-4">
              <div className="bg-red-600 h-full transition-all" style={{ width: `${(hp / INITIAL_HP) * 100}%` }} />
            </div>

            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2"><Beer className="text-blue-500" /> KÄNNI</div>
              <div className="font-bold">{mana} / {INITIAL_MANA}</div>
            </div>
            <div className="w-full bg-zinc-800 h-4">
              <div className="bg-blue-600 h-full transition-all" style={{ width: `${(mana / INITIAL_MANA) * 100}%` }} />
            </div>
          </div>

          {/* Inventory */}
          <div className="pixel-border p-4 bg-zinc-900 flex-1 flex flex-col min-h-[200px]">
            <h2 className="text-sm font-bold mb-2 flex items-center gap-2 border-b border-zinc-800 pb-1">
              <Backpack size={16} /> INVENTORY ({inventory.length}/6)
            </h2>
            <div className="grid grid-cols-2 gap-2 overflow-y-auto">
              {inventory.map((item, i) => (
                <button 
                  key={i} 
                  onClick={() => useItem(i)}
                  className="text-xs p-2 bg-zinc-800 border-2 border-zinc-700 hover:border-yellow-500 text-left truncate"
                  title={item.description}
                >
                  {item.name}
                </button>
              ))}
              {Array.from({ length: 6 - inventory.length }).map((_, i) => (
                <div key={`empty-${i}`} className="h-10 bg-zinc-900/50 border-2 border-zinc-800 border-dashed" />
              ))}
            </div>
          </div>

          {/* Message Log */}
          <div className="pixel-border p-4 bg-zinc-900 h-40 flex flex-col">
            <h2 className="text-sm font-bold mb-2 flex items-center gap-2 border-b border-zinc-800 pb-1">
              <MessageSquare size={16} /> LOG
            </h2>
            <div className="flex-1 overflow-y-auto text-xs space-y-1 font-mono">
              {messages.map((msg, i) => (
                <p key={i} className={i === 0 ? "text-yellow-400" : "text-zinc-500"}>
                  {i === 0 ? "> " : ""}{msg}
                </p>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
