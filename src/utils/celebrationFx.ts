import confetti from 'canvas-confetti';

const CONFETTI_Z_INDEX = 200;

const PIRATE_GOLD_PALETTE = ['#fbbf24', '#fde047', '#f59e0b', '#38bdf8', '#f8fafc'];
const JACKPOT_PALETTE = ['#fbbf24', '#fef08a', '#22d3ee', '#38bdf8', '#f43f5e', '#ffffff'];
const VICTORY_PALETTE = ['#fbbf24', '#fde047', '#f97316', '#38bdf8', '#ef4444', '#ffffff'];

function canAnimateConfetti(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  try {
    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return false;
    }
  } catch {
    // Ignore environments with restricted matchMedia access
  }
  return true;
}

function safeFire(options: confetti.Options): void {
  if (!canAnimateConfetti()) return;
  try {
    void confetti({
      disableForReducedMotion: true,
      zIndex: CONFETTI_Z_INDEX,
      ...options,
    });
  } catch {
    // Gracefully skip if 2D canvas rendering is unavailable
  }
}

function scheduleBurst(delayMs: number, options: confetti.Options): void {
  if (!canAnimateConfetti()) return;
  window.setTimeout(() => {
    safeFire(options);
  }, delayMs);
}

/**
 * Brisk dual-burst gold, amber, and cyan spark celebration.
 * Used for hero unlocks, skin unlocks, cosmetic unlocks, and mastery upgrades.
 */
export function firePirateCelebration(): void {
  if (!canAnimateConfetti()) return;

  safeFire({
    particleCount: 42,
    spread: 68,
    startVelocity: 40,
    ticks: 150,
    gravity: 0.95,
    scalar: 0.95,
    origin: { x: 0.5, y: 0.62 },
    colors: PIRATE_GOLD_PALETTE,
  });

  scheduleBurst(140, {
    particleCount: 28,
    spread: 92,
    startVelocity: 32,
    ticks: 140,
    gravity: 0.9,
    scalar: 0.85,
    origin: { x: 0.5, y: 0.54 },
    colors: PIRATE_GOLD_PALETTE,
    shapes: ['star', 'circle'],
  });
}

/**
 * Dramatic twin side-cannon + center starburst in 24K gold, diamond cyan, and crimson.
 * Used for Lucky Wheel reward popups, Top-Up confirmations, S-Tier summons, and milestone upgrades.
 */
export function fireJackpotConfetti(): void {
  if (!canAnimateConfetti()) return;

  // Twin broadside pirate cannons
  safeFire({
    particleCount: 48,
    angle: 60,
    spread: 62,
    startVelocity: 54,
    ticks: 200,
    gravity: 0.9,
    origin: { x: 0.04, y: 0.72 },
    colors: JACKPOT_PALETTE,
  });
  safeFire({
    particleCount: 48,
    angle: 120,
    spread: 62,
    startVelocity: 54,
    ticks: 200,
    gravity: 0.9,
    origin: { x: 0.96, y: 0.72 },
    colors: JACKPOT_PALETTE,
  });

  // Center golden starburst
  scheduleBurst(150, {
    particleCount: 64,
    spread: 115,
    startVelocity: 38,
    ticks: 185,
    gravity: 0.85,
    scalar: 1.05,
    origin: { x: 0.5, y: 0.48 },
    colors: JACKPOT_PALETTE,
    shapes: ['star', 'square', 'circle'],
  });

  // Shimmering follow-up cascade
  scheduleBurst(340, {
    particleCount: 34,
    spread: 130,
    startVelocity: 28,
    ticks: 165,
    gravity: 0.8,
    scalar: 0.9,
    origin: { x: 0.5, y: 0.34 },
    colors: ['#fbbf24', '#fef08a', '#22d3ee', '#ffffff'],
    shapes: ['star', 'circle'],
  });
}

/**
 * Triumphant Grand Line victory cannon shower fired on player match wins.
 */
export function fireVictoryConfetti(): void {
  if (!canAnimateConfetti()) return;

  const fireSalvo = (count: number, velocity: number, yOrigin: number) => {
    safeFire({
      particleCount: count,
      angle: 58,
      spread: 58,
      startVelocity: velocity,
      ticks: 220,
      gravity: 0.92,
      origin: { x: 0.02, y: yOrigin },
      colors: VICTORY_PALETTE,
    });
    safeFire({
      particleCount: count,
      angle: 122,
      spread: 58,
      startVelocity: velocity,
      ticks: 220,
      gravity: 0.92,
      origin: { x: 0.98, y: yOrigin },
      colors: VICTORY_PALETTE,
    });
  };

  fireSalvo(46, 56, 0.76);

  scheduleBurst(220, {
    particleCount: 55,
    spread: 100,
    startVelocity: 42,
    ticks: 200,
    gravity: 0.85,
    scalar: 1.1,
    origin: { x: 0.5, y: 0.42 },
    colors: VICTORY_PALETTE,
    shapes: ['star', 'square'],
  });

  window.setTimeout(() => {
    fireSalvo(36, 48, 0.62);
  }, 440);
}

/**
 * Rank-Up themed burst using the rank's signature accent color plus 24K gold highlights.
 */
export function fireRankUpConfetti(accentHex = '#fbbf24'): void {
  if (!canAnimateConfetti()) return;

  const trimmed = accentHex.trim();
  const safeAccent = /^#[0-9a-fA-F]{3,8}$/.test(trimmed) ? trimmed : '#fbbf24';
  const palette = [safeAccent, '#fbbf24', '#fef08a', '#f8fafc'];

  safeFire({
    particleCount: 54,
    spread: 85,
    startVelocity: 44,
    ticks: 190,
    gravity: 0.88,
    scalar: 1.05,
    origin: { x: 0.5, y: 0.56 },
    colors: palette,
    shapes: ['star', 'circle', 'square'],
  });

  scheduleBurst(180, {
    particleCount: 30,
    angle: 65,
    spread: 50,
    startVelocity: 45,
    ticks: 170,
    origin: { x: 0.14, y: 0.68 },
    colors: palette,
  });

  scheduleBurst(180, {
    particleCount: 30,
    angle: 115,
    spread: 50,
    startVelocity: 45,
    ticks: 170,
    origin: { x: 0.86, y: 0.68 },
    colors: palette,
  });
}
