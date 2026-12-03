// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between title, countdown, race, paused
// and finished screens.
// ?seed=N fixes the race. ?shot=start|play|finish (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, PHASE_TITLE, PHASE_COUNTDOWN, PHASE_RACE, PHASE_PAUSED, PHASE_FINISHED } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, ACTION_MUTE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

world.state.bestMs = readBest();

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = PHASE_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let lastCount = -1;

  function announce(text) {
    status.textContent = text;
  }

  function handleEvents(events) {
    for (const e of events) {
      if (e === 'lap') {
        audio.lapChime();
        world.state.message = `LAP ${Math.min(world.state.player.lap, 3)}`;
        world.state.messageUntil = world.state.time + 1.6;
        announce(`Lap ${world.state.player.lap} of 3`);
      } else if (e === 'finish') {
        audio.finishFanfare();
        const p = world.state.player;
        const totalMs = Math.round(p.totalTime * 1000);
        if (world.state.bestMs === 0 || totalMs < world.state.bestMs) {
          world.state.bestMs = totalMs;
          saveBest(totalMs);
        }
        announce(`Finished ${p.position === 1 ? 'first' : 'in position ' + p.position}`);
      } else if (e === 'overtake') {
        audio.overtake();
      } else if (e === 'count') {
        const n = world.state.countShown;
        if (n !== lastCount) {
          lastCount = n;
          audio.countBeep(n === 0);
        }
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const pressed = input.takePressed();
    if (pressed.has(ACTION_MUTE)) audio.setMuted(!audio.isMuted());
    if (pressed.has(ACTION_CONFIRM)) audio.unlock();
    if (pressed.has(ACTION_RESTART) && screen !== PHASE_TITLE) {
      world.startCountdown();
      screen = PHASE_COUNTDOWN;
      lastCount = -1;
    }
    if (pressed.has(ACTION_PAUSE)) {
      if (screen === PHASE_RACE) {
        world.pause();
        screen = PHASE_PAUSED;
      } else if (screen === PHASE_PAUSED) {
        world.resume();
        screen = PHASE_RACE;
      }
    }
    if (pressed.has(ACTION_CONFIRM)) {
      audio.unlock();
      if (screen === PHASE_TITLE) {
        world.startCountdown();
        screen = PHASE_COUNTDOWN;
        lastCount = -1;
        announce('Race starting');
      } else if (screen === PHASE_FINISHED) {
        world.startCountdown();
        screen = PHASE_COUNTDOWN;
        lastCount = -1;
      }
    }
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    if (screen === PHASE_RACE || screen === PHASE_COUNTDOWN) {
      accumulator += dt;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const events = world.step(input.drive(), STEP);
        handleEvents(events);
        screen = world.state.phase;
        if (screen !== PHASE_RACE && screen !== PHASE_COUNTDOWN) break;
      }
    }
    const p = world.state.player;
    audio.update(
      Math.abs(p.speed) / 425,
      p.drifting || p.offTrack,
      screen === PHASE_RACE,
    );
    renderer.draw(world.state, screen, world.state.bestMs);
  }

  announce('Sunset Grand Prix. Press Enter to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
