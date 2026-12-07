// Harbour Cup Soccer — pitch, timing and tuning constants.
// One file, one job: every number the world, AI and renderer share lives here
// so a balance tweak never means hunting through the game logic.
export const STEP = 1 / 60;
export const VIEW = { width: 1280, height: 720 };

// The pitch, in canvas pixels. Goals sit on the left and right edges.
export const FIELD = {
  left: 70,
  right: 1210,
  top: 112,
  bottom: 618,
  goalTop: 305,
  goalBottom: 425,
  goalDepth: 26,
  centerX: 640,
  centerY: 365,
};

// A match is two real-time halves of 90 seconds, shown as 45:00 + 45:00.
export const MATCH = {
  halfSeconds: 90,
  halves: 2,
  displayMinutes: 90,
  goalCelebrationSeconds: 3.2,
  halftimeSeconds: 3.0,
};

export const BALL = {
  radius: 9,
  friction: 0.62,
  maxSpeed: 980,
  passSpeed: 560,
  shootBaseSpeed: 520,
  shootBonusSpeed: 480,
  gravity: 1500,
};

export const PLAYER = {
  radius: 15,
  baseSpeed: 178,
  sprintMultiplier: 1.38,
  sprintDrain: 26,
  staminaRegen: 13,
  tackleRange: 22,
  interceptRange: 20,
  controlSwitchCooldown: 0.35,
};

// The three named tactics the player switches with keys 1 / 2 / 3.
export const TACTICS = [
  { name: 'High Press', hint: 'Everyone hunts the ball' },
  { name: 'Counter Attack', hint: 'Sit deep, then sprint forward' },
  { name: 'Possession 4-1', hint: 'Short passes, keep the ball' },
];

export const CONTROLS = {
  move: 'WASD / Arrow keys',
  pass: 'J or X — pass (click: pass toward the cursor)',
  shoot: 'Hold K or Z to charge, release to shoot',
  sprint: 'Shift or L — sprint (drains stamina)',
  tactic: '1 / 2 / 3 — High Press / Counter Attack / Possession 4-1',
  pause: 'P — pause',
  confirm: 'Enter — start / next match',
};

// Scoreboard and HUD copy, kept in one place so render.js stays visual.
export const HUD = {
  title: 'HARBOUR CUP SOCCER',
  league: 'Harbour City League · 5-a-side arcade football',
  pressEnter: 'Press Enter — Quick Match',
  pressCup: 'Press C — Harbour Cup',
  teamHint: 'Up / Down — pick your team',
  fullTime: 'FULL TIME',
  goalBanner: 'GOAL!',
};
