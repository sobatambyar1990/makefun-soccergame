// Senja Cup — Kampung Football: stamina. Sprinting is fast but it costs
// fitness; resting (or just jogging) lets a player recover. A tired player
// — under the tired threshold — moves noticeably slower, so sprinting has
// to be spent on the runs that matter.

import { TUNING } from './config.js';

export function fullStamina() {
  return TUNING.staminaMax;
}

// Drain while the player sprints and moves, recover while they rest.
// Returns the player's new stamina, clamped to [0, max].
export function stepStamina(player, sprinting, moving, dt) {
  if (sprinting && moving && player.stamina > 0) {
    player.stamina = Math.max(0, player.stamina - TUNING.sprintDrain * dt);
  } else {
    player.stamina = Math.min(
      TUNING.staminaMax,
      player.stamina + TUNING.staminaRegen * dt,
    );
  }
  return player.stamina;
}

export function isTired(player) {
  return player.stamina < TUNING.tiredBelow;
}

// The speed multiplier a player's fitness gives them: full pace when
// fresh, a clear penalty when tired.
export function staminaSpeedFactor(player) {
  return isTired(player) ? TUNING.tiredFactor : 1;
}

// The stamina bar's fill (0..1) and its colour: green while fresh, amber
// as it drops, red when the player is running on empty.
export function staminaBar(player) {
  const frac = Math.max(0, Math.min(1, player.stamina / TUNING.staminaMax));
  const colour = frac > 0.5 ? '#7ee081' : frac > 0.15 ? '#ffd23e' : '#ff5d5d';
  return { frac, colour, tired: isTired(player) };
}
