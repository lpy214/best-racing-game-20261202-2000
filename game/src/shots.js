// Screenshot scenes (?shot=start|play|finish, with &seed=N): stage one moment of
// the race deterministically, paint it twice and set window.__shotReady, so a
// headless browser can capture the exact frame. The scenes drive the player
// car with the same autopilot the rivals use — no hand-placed cars.

import { STEP } from './config.js';
import { PHASE_COUNTDOWN, PHASE_RACE, PHASE_FINISHED } from './world.js';

const NEUTRAL_DRIVE = { up: false, down: false, left: false, right: false, brake: false };

function runSteps(world, n, autopilot) {
  for (let i = 0; i < n; i++) {
    if (autopilot) world.autopilot(STEP);
    world.step(NEUTRAL_DRIVE, STEP);
    if (world.state.phase === PHASE_FINISHED) break;
  }
}

export function stageShot(name, world) {
  const state = world.state;
  if (name === 'start') {
    world.startCountdown();
    // Sit on the grid at the first light: cars lined up, countdown showing 3.
    state.countdown = 2.9;
    state.countShown = 3;
    return { screen: PHASE_COUNTDOWN, best: state.bestMs };
  }
  if (name === 'play') {
    world.startCountdown();
    // Lights out, then ~11 seconds of racing: the pack spread through turn one
    // and the S-curves, HUD live, player mid-pack fighting forward.
    runSteps(world, Math.round(3.2 / STEP), false);
    runSteps(world, Math.round(11 / STEP), true);
    return { screen: PHASE_RACE, best: state.bestMs };
  }
  if (name === 'finish') {
    world.startCountdown();
    // A whole race at autopilot pace, then the results board.
    runSteps(world, Math.round(3.2 / STEP), false);
    runSteps(world, Math.round(400 / STEP), true);
    if (state.phase !== PHASE_FINISHED) {
      // Autopilot was slow: force the flag so the scene still shows results.
      state.phase = PHASE_FINISHED;
      const p = state.player;
      p.finished = true;
      p.totalTime = state.time;
      p.finishTime = state.time;
    }
    return { screen: PHASE_FINISHED, best: state.bestMs };
  }
  return { screen: PHASE_COUNTDOWN, best: state.bestMs };
}
