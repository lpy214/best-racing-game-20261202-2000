// The race itself: car physics, rival AI, lap counting, positions and timing.
// Cars are points with a heading and a speed; progress is distance along the
// centerline, so a lap can only count after the car passed every quarter gate.

import { STEP, LAPS, CAR_COUNT, HALF_WIDTH, PLAYER, RIVALS, CAR } from './config.js';
import {
  TRACK_LENGTH,
  nearestOnTrack,
  pointAtOffset,
  maxCurvatureAhead,
  forwardDist,
  wrapS,
  gateIndex,
} from './track.js';

export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACE = 'race';
export const PHASE_PAUSED = 'paused';
export const PHASE_FINISHED = 'finished';

export const EVENT_LAP = 'lap';
export const EVENT_FINISH = 'finish';
export const EVENT_OVERTAKE = 'overtake';
export const EVENT_COUNT = 'count';

function makeCar(i, isPlayer) {
  const rival = isPlayer ? null : RIVALS[i - 1];
  return {
    index: i,
    isPlayer,
    name: isPlayer ? 'YOU' : rival.name,
    color: isPlayer ? '#ffcf3f' : rival.color,
    number: isPlayer ? 1 : rival.number,
    topSpeed: isPlayer ? PLAYER.topSpeed : rival.topSpeed,
    caution: isPlayer ? 1 : rival.caution,
    line: isPlayer ? 0 : rival.line,
    x: 0, y: 0, angle: 0, speed: 0,
    s: 0, hint: 0, lateral: 0,
    lap: 1,
    gates: new Set([0]),
    lapStart: 0,
    lapTimes: [],
    totalTime: 0,
    finished: false,
    finishTime: 0,
    position: i + 1,
    progress: 0,
    offTrack: false,
    drifting: false,
    steerVis: 0,
  };
}

export function createWorld(random) {
  const cars = [];
  for (let i = 0; i < CAR_COUNT; i++) cars.push(makeCar(i, i === 0));
  const state = {
    phase: PHASE_TITLE,
    countdown: 0,
    countShown: -1,
    time: 0,
    cars,
    player: cars[0],
    skids: [],
    puffs: [],
    message: '',
    messageUntil: 0,
    bestMs: 0,
    seed: 0,
  };

  function placeOnGrid() {
    // Two columns behind the start line: the rivals ahead in speed order,
    // the player last (P6) so there is something to fight through.
    const order = [1, 2, 3, 4, 5, 0];
    order.forEach((carIdx, slot) => {
      const car = cars[carIdx];
      const col = slot % 2;
      // Staggered by slot, never tied, so the grid order is the position order.
      const behind = 26 + slot * 23;
      const lat = col === 0 ? -22 : 22;
      const p = pointAtOffset(TRACK_LENGTH - behind, lat);
      car.x = p.x;
      car.y = p.y;
      car.angle = p.angle;
      car.speed = 0;
      car.s = wrapS(TRACK_LENGTH - behind);
      car.hint = Math.floor(car.s / 4);
      car.lateral = lat;
      car.lap = 1;
      car.gates = new Set([0]);
      car.lapStart = 0;
      car.lapTimes = [];
      car.totalTime = 0;
      car.finished = false;
      car.finishTime = 0;
      car.progress = -behind;
    });
    state.skids = [];
    state.puffs = [];
    state.time = 0;
    state.message = '';
    rankCars();
  }

  function startCountdown() {
    placeOnGrid();
    state.phase = PHASE_COUNTDOWN;
    state.countdown = 3.2;
    state.countShown = -1;
  }

  function rankCars() {
    const sorted = [...cars].sort((a, b) => b.progress - a.progress);
    sorted.forEach((car, i) => {
      if (car.position !== i + 1 && car.isPlayer && i + 1 < car.position) {
        state.events.push(EVENT_OVERTAKE);
      }
      car.position = i + 1;
    });
  }

  function updateCarProgress(car) {
    const near = nearestOnTrack(car.x, car.y, car.hint);
    car.hint = near.index;
    // Progress only creeps forward: a cut corner cannot teleport the car.
    let ds = near.s - car.s;
    if (ds > TRACK_LENGTH / 2) ds -= TRACK_LENGTH;
    if (ds < -TRACK_LENGTH / 2) ds += TRACK_LENGTH;
    const maxStep = Math.max(14, Math.abs(car.speed) * STEP + 6);
    ds = Math.max(-maxStep, Math.min(maxStep, ds));
    car.s = wrapS(car.s + ds);
    car.lateral = near.lateral;
    car.progress = (car.lap - 1) * TRACK_LENGTH + car.s;
    car.gates.add(gateIndex(car.s));
    if (car.s < TRACK_LENGTH * 0.08 && car.gates.size === 4 && !car.finished) {
      // Crossed the line with every gate visited: a lap counts.
      const now = state.time;
      const lapMs = Math.round((now - car.lapStart) * 1000);
      if (car.lap > 1 || car.lapStart > 0) car.lapTimes.push(lapMs);
      car.lapStart = now;
      car.gates = new Set([0]);
      if (car.lap >= LAPS) {
        car.finished = true;
        car.finishTime = now;
        car.totalTime = now;
        if (car.isPlayer) {
          state.events.push(EVENT_FINISH);
          state.phase = PHASE_FINISHED;
        }
      } else {
        car.lap += 1;
        if (car.isPlayer) state.events.push(EVENT_LAP);
      }
    }
    // Off the asphalt: slower, looser, dusty.
    car.offTrack = Math.abs(car.lateral) > HALF_WIDTH;
  }

  function drivePlayer(car, drive, dt) {
    const top = car.offTrack ? PLAYER.offTrackTop : PLAYER.topSpeed;
    if (drive.up) car.speed += PLAYER.accel * dt * (car.offTrack ? 0.55 : 1);
    if (drive.down) {
      car.speed -= (car.speed > 20 ? PLAYER.brake : PLAYER.accel * 0.7) * dt;
    }
    if (drive.brake) {
      car.speed -= PLAYER.brake * 0.9 * dt;
      car.drifting = Math.abs(car.speed) > 120;
    } else {
      car.drifting = false;
    }
    if (!drive.up && !drive.down) car.speed -= Math.sign(car.speed) * 90 * dt;
    if (car.offTrack) car.speed -= Math.sign(car.speed) * 130 * dt;
    car.speed = Math.max(-PLAYER.reverseMax, Math.min(top, car.speed));
    if (Math.abs(car.speed) < 4 && !drive.up && !drive.down) car.speed = 0;
    const steerInput = (drive.left ? -1 : 0) + (drive.right ? 1 : 0);
    const grip = Math.min(1, Math.abs(car.speed) / 150);
    const turn = steerInput * PLAYER.turnRate * grip * (car.drifting ? PLAYER.driftTurn : 1) * (car.offTrack ? 0.72 : 1);
    car.angle += turn * dt * Math.sign(car.speed || 1);
    car.steerVis = steerInput;
  }

  function driveAI(car, dt) {
    // Stanley steering: aim along the track's heading at the car's own
    // position, corrected by the cross-track error to its racing line, so
    // the car converges to its line instead of cutting the corner's chord.
    // Speed comes from the worst turn just ahead.
    const curve = maxCurvatureAhead(car.s);
    let target = car.topSpeed * car.caution * (1 - Math.min(0.5, curve * 360));
    // Rubber band: keep the pack honest without ever gifting the race.
    const gap = state.player.progress - car.progress;
    if (gap > 500) target *= 1.07;
    else if (gap < -500) target *= 0.94;
    // Do not ram the car ahead: ease off and slip to the side.
    let sideBias = 0;
    for (const other of cars) {
      if (other === car) continue;
      const gapAhead = forwardDist(car.s, other.s);
      if (gapAhead < 90 && gapAhead > 0 && Math.abs(other.lateral - car.lateral) < 30) {
        target = Math.min(target, Math.max(120, other.speed * 0.92));
        sideBias = other.lateral > 0 ? -18 : 18;
      }
    }
    const trackAngle = pointAtOffset(car.s, 0).angle;
    const latErr = car.line + sideBias - car.lateral;
    const desired = trackAngle + Math.atan2(latErr * 0.9, Math.max(60, car.speed * 0.6));
    let diff = desired - car.angle;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    const steer = Math.max(-1, Math.min(1, diff * 2.3));
    const top = car.offTrack ? PLAYER.offTrackTop : car.topSpeed;
    if (car.speed < target) car.speed += 400 * dt;
    else car.speed -= 620 * dt;
    car.speed = Math.max(60, Math.min(top, car.speed));
    const grip = Math.min(1, Math.abs(car.speed) / 120);
    car.angle += steer * 2.9 * grip * dt;
    car.steerVis = steer;
  }

  function moveCar(car, dt) {
    const nx = Math.cos(car.angle);
    const ny = Math.sin(car.angle);
    car.x += nx * car.speed * dt;
    car.y += ny * car.speed * dt;
    // Soft wall: far outside the track the grass pushes the car back in.
    const near = nearestOnTrack(car.x, car.y, car.hint);
    if (Math.abs(near.lateral) > HALF_WIDTH + 46) {
      const push = pointAtOffset(near.s, Math.sign(near.lateral) * (HALF_WIDTH + 44));
      car.x = push.x;
      car.y = push.y;
      car.speed *= 0.82;
    }
    if (car.drifting || car.offTrack) {
      state.skids.push({ x: car.x, y: car.y, angle: car.angle, life: 1 });
      if (state.skids.length > 240) state.skids.splice(0, state.skids.length - 240);
    }
    if (car.offTrack && Math.abs(car.speed) > 60 && random.next() < 0.5) {
      state.puffs.push({ x: car.x, y: car.y, vx: -nx * 30, vy: -ny * 30, life: 0.7, max: 0.7 });
    }
  }

  function collide() {
    for (let i = 0; i < cars.length; i++) {
      for (let j = i + 1; j < cars.length; j++) {
        const a = cars[i];
        const b = cars[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = CAR.radius * 2 - 4;
        if (d > 0.01 && d < min) {
          const push = (min - d) / 2;
          const ux = dx / d;
          const uy = dy / d;
          a.x -= ux * push;
          a.y -= uy * push;
          b.x += ux * push;
          b.y += uy * push;
          const swap = (a.speed + b.speed) / 2;
          a.speed = a.speed * 0.86 + swap * 0.14;
          b.speed = b.speed * 0.86 + swap * 0.14;
        }
      }
    }
  }

  function step(drive, dt) {
    state.events = [];
    if (state.phase === PHASE_COUNTDOWN) {
      state.countdown -= dt;
      const shown = state.countdown > 2.2 ? 3 : state.countdown > 1.2 ? 2 : state.countdown > 0.2 ? 1 : 0;
      if (shown !== state.countShown) {
        state.countShown = shown;
        state.events.push(EVENT_COUNT);
        if (shown === 0) {
          state.phase = PHASE_RACE;
          state.time = 0;
          for (const car of cars) car.lapStart = 0;
        }
      }
      return state.events;
    }
    if (state.phase !== PHASE_RACE) return state.events;
    state.time += dt;
    drivePlayer(state.player, drive, dt);
    for (const car of cars) if (!car.isPlayer) driveAI(car, dt);
    for (const car of cars) moveCar(car, dt);
    collide();
    for (const car of cars) updateCarProgress(car);
    rankCars();
    for (const s of state.skids) s.life -= dt * 0.35;
    state.skids = state.skids.filter((s) => s.life > 0);
    for (const p of state.puffs) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    state.puffs = state.puffs.filter((p) => p.life > 0);
    if (state.time > state.messageUntil) state.message = '';
    return state.events;
  }

  return {
    state,
    startCountdown,
    step,
    toTitle() {
      state.phase = PHASE_TITLE;
      placeOnGrid();
    },
    pause() {
      if (state.phase === PHASE_RACE) state.phase = PHASE_PAUSED;
    },
    resume() {
      if (state.phase === PHASE_PAUSED) state.phase = PHASE_RACE;
    },
    /** Let the AI drive the player car (used by the screenshot scenes). */
    autopilot(dt) {
      const p = state.player;
      const fake = { ...p, isPlayer: false, topSpeed: PLAYER.topSpeed * 0.99, caution: 1, line: -8 };
      const saved = state.player;
      state.player = fake;
      driveAI(fake, dt);
      state.player = saved;
      p.speed = fake.speed;
      p.angle = fake.angle;
      p.steerVis = fake.steerVis;
    },
  };
}
