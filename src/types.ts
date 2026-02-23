export type Scene = 'splash' | 'menu' | 'selection' | 'settings' | 'game' | 'gameover' | 'achievements';

export interface Achievement {
  id: string;
  name: string;
  description: string;
  isHidden: boolean;
  target: number;
}

export interface AchievementState {
  unlockedIds: string[];
  progress: Record<string, number>;
}

export type Difficulty = 'easy' | 'extreme';
export type GraphicsMode = 'normal' | 'arcade';

export interface GameSettings {
  language: 'pt' | 'en' | 'jp';
  volume: number;
  isMuted: boolean;
  difficulty: Difficulty;
  graphics: GraphicsMode;
}

export interface Character {
  id: string;
  name: string;
  ability: string;
  description: string;
  color: string;
  gradient: string;
  bgm?: string;
  bgmAuthor?: string;
  isEasterEgg?: boolean;
}

export interface Enemy {
  id: string;
  type: 'basic' | 'fast' | 'tank';
  problems: string[];
  currentProblemIndex: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  speed: number;
  alpha: number;
  spawnTime: number;
  isFadingIn: boolean;
  isKnockback: boolean;
  knockbackDir: { x: number, y: number };
  knockbackTimer: number;
  isAlly?: boolean;
  _answers: string[];
}

export interface Projectile {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
}
