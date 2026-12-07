// Senja Cup — stamina: sprinting drains it, resting restores it, and a
// tired player (below TUNING.tiredBelow) runs slower until they recover.
// Only the controlled player's sprint drains stamina; everyone else recovers.
import { TUNING, COMMENTARY } from './config.js';

export function speedMultiplier(player, sprinting) {
  if (sprinting) return TUNING.sprintMult;
  if (player.stamina < TUNING.tiredBelow) return TUNING.tiredMult;
  return 1;
}

// Apply one step of stamina bookkeeping for the controlled player.
// Returns whether they are actually sprinting this step.
export function applySprint(state, player, input, dt) {
  const wantSprint = input.sprint && player.stamina > 0;
  if (wantSprint) {
    player.stamina = Math.max(0, player.stamina - TUNING.sprintDrain * dt);
  } else {
    player.stamina = Math.min(100, player.stamina + TUNING.staminaRegen * dt);
  }
  if (player.stamina < TUNING.tiredBelow && !player._tiredWarned) {
    player._tiredWarned = true;
    state.log.unshift(COMMENTARY.tired);
    state.log = state.log.slice(0, 5);
  }
  if (player.stamina > 40) player._tiredWarned = false;
  return wantSprint;
}

// Everyone who is not controlled just recovers.
export function recoverStamina(state, dt) {
  for (const p of state.players) {
    if (!p.controlled) p.stamina = Math.min(100, p.stamina + TUNING.staminaRegen * dt);
  }
}
