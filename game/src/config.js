// EMBERFALL — Forge of the Falling Stars.
// Every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 648 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  width: 124,
  height: 48,
  speed: 640,
  invulnerable: 1.5,
  /** Seconds between attune presses; stops the target colour flickering. */
  attuneCooldown: 0.3,
};

export const LIVES = 3;

/** The four ember colours the crucible can attune to. */
export const EMBER_COLORS = [
  { name: 'RUBY', main: '#ff5a4e', glow: '#ff9a8a', dark: '#8f1d16' },
  { name: 'AZURE', main: '#38b6ff', glow: '#9adcff', dark: '#0b4d7a' },
  { name: 'EMERALD', main: '#3ddc84', glow: '#a5f2c6', dark: '#0d6b38' },
  { name: 'VIOLET', main: '#b388ff', glow: '#ddc8ff', dark: '#4d2a99' },
];

/** How many colours are in play at each wave: 2, then 3 from wave 3, then 4 from wave 5. */
export function colorsInWave(wave) {
  if (wave >= 5) return 4;
  if (wave >= 3) return 3;
  return 2;
}

/** Target catches needed to clear a wave. */
export function waveQuota(wave) {
  return 8 + wave * 2;
}

/** Wave-clear bonus in points. */
export function waveBonus(wave) {
  return 50 * wave;
}

export const EMBER = {
  radius: 13,
  baseSpeed: 150,
  speedPerWave: 24,
  speedJitter: 70,
  /** Seconds between spawns at wave 1; shrinks every wave. */
  interval: 0.85,
  intervalScale: 0.92,
  minInterval: 0.26,
  /** Points for a matched catch, plus 2 per combo step (capped below). */
  basePoints: 10,
  comboStep: 2,
  comboCap: 20,
  /** Points lost for catching the wrong colour (never below zero). */
  wrongPenalty: 5,
};

export const NOVA = {
  radius: 17,
  /** Chance a spawn is a supernova instead of a normal ember. */
  chance: 0.07,
  speedBonus: 120,
  basePoints: 50,
};

export const SHARD = {
  radius: 16,
  /** Chance a spawn is a void shard; grows a little every wave. */
  baseChance: 0.1,
  chancePerWave: 0.02,
  maxChance: 0.28,
  speedBonus: 40,
};

/** Seconds of play per wave is quota-driven, not time-driven; waves cap here. */
export const MAX_WAVE = 12;

/** How many falling things and particles can exist at once; pools are allocated once, at boot. */
export const POOL_SIZE = 72;
export const PARTICLE_POOL = 320;
export const POPUP_POOL = 24;

export const PALETTE = {
  backdrop: '#070a1e',
  skyTop: '#0b1030',
  skyMid: '#1a1440',
  skyLow: '#2a0f3f',
  ground: '#171029',
  groundLine: '#3a2a5e',
  text: '#f4f1ff',
  muted: '#a99ecf',
  gold: '#ffd75e',
  danger: '#ff4d6d',
  panel: 'rgba(16, 12, 38, 0.92)',
  panelEdge: '#6b5ce7',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall.best';
