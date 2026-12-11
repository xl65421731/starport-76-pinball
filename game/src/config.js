// Starport 76 Pinball - tuning constants.
// Every physics and scoring number lives here so the same table can be
// reproduced from the README alone. Units: pixels, seconds, degrees.
export const FIELD = { width: 1280, height: 720 };      // canvas size
export const PLAY = { left: 140, right: 1140, top: 40, bottom: 690 }; // playfield bounds
export const GRAVITY = 1800;            // px/s^2 straight down
export const STEP = 1 / 240;            // physics substep, seconds (240 Hz)
export const MAX_SUBSTEPS = 8;          // per frame cap, prevents tunneling
export const BALL_RADIUS = 11;
export const RESTITUTION_WALL = 0.55;   // bounciness off rails and walls
export const RESTITUTION_BUMPER = 1.15; // bumpers add energy (>1 = active hit)
export const RESTITUTION_FLIPPER = 0.85; // tuned 12-10 for livier saves
export const TANGENT_DAMP = 0.995;      // tangential friction per substep
export const BUMPER_KICK = 460;         // px/s impulse added along hit normal (tuned 12-10)
export const BUMPER_RADIUS = 24;
export const FLIPPER_LENGTH = 92;
export const FLIPPER_REST_DEG = -32;    // angle at rest, degrees from horizontal
export const FLIPPER_UP_DEG = 24;       // angle when held
export const FLIPPER_SPEED = 1600;      // deg/s swing speed (tuned 12-10)
export const PLUNGER_MAX = 0.55;        // seconds of charge for full pull
export const PLUNGER_SPEED = 2000;      // px/s launch speed at full charge (tuned 12-10)
export const TILT_KICK = 260;           // px/s nudge impulse
export const TILT_LIMIT = 3;            // nudges per ball before tilt
// Scoring table (README mirrors this).
export const SCORE = {
  bumper: 100, slingshot: 50, target: 500, loop: 1000, lock: 5000, drain: 0,
};
export const COMBO_WINDOW = 30;         // seconds to chain lamp hits
export const COMBO_STEP = 1;            // multiplier += 1 per bank cleared, cap below
export const COMBO_MAX = 5;
export const BALLS_PER_GAME = 3;
export const MULTIBALL_DURATION = 30; // seconds of multi-ball after bank clear
export const LOCK_SCORE = 5000;      // lock-lane rail score
export const THEME = {
  bg: '#05070d', deck: '#101827', rail: '#3b82f6', glow: '#22d3ee',
  ball: '#e2e8f0', flipper: '#f59e0b', lamp: '#ef4444', lampOn: '#fde047',
  text: '#94a3b8', score: '#f8fafc', port: '#7dd3fc',
};
// Sound synthesis parameters (all sounds are WebAudio-generated, no files).
export const AUDIO = {
  master: 0.6,          // master gain, 0..1
  muteKey: 'm',         // M toggles mute
};
