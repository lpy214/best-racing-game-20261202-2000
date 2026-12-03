// Everything on screen: the circuit, the cars, the HUD and the title, pause and
// results screens. The whole track fits the 1280x720 logical field, so one
// screenshot shows the race: track, cars, lap counter, speed and finish line.

import { FIELD, PALETTE, FONT, LAPS, KMH, HALF_WIDTH, CAR, BEST_KEY } from './config.js';
import { TRACK_LENGTH, SAMPLES, pointAtOffset } from './track.js';
import {
  PHASE_TITLE,
  PHASE_COUNTDOWN,
  PHASE_RACE,
  PHASE_PAUSED,
  PHASE_FINISHED,
} from './world.js';

const W = FIELD.width;
const H = FIELD.height;

function fmtTime(ms) {
  if (ms == null || !Number.isFinite(ms)) return '--:--.---';
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const mm = Math.floor(ms % 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(mm).padStart(3, '0')}`;
}

function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.scale(dpr, dpr);

  // Pre-render the static scenery once: grass, runoff, stands, trees.
  const scenery = document.createElement('canvas');
  scenery.width = W;
  scenery.height = H;
  paintScenery(scenery.getContext('2d'));

  function paintScenery(g) {
    g.fillStyle = PALETTE.grassA;
    g.fillRect(0, 0, W, H);
    // Mow stripes.
    g.fillStyle = PALETTE.grassB;
    for (let y = 0; y < H; y += 90) g.fillRect(0, y, W, 45);
    // Sandy runoff outside the fast corners, kept clear of the asphalt.
    g.fillStyle = PALETTE.runoff;
    const runoffSpots = [[1192, 330, 74], [1150, 500, 66], [470, 628, 78], [88, 300, 68]];
    for (const [x, y, r] of runoffSpots) {
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    // Grandstand along the start straight.
    g.fillStyle = PALETTE.stand;
    g.fillRect(330, 18, 420, 34);
    g.fillStyle = PALETTE.standRoof;
    g.fillRect(330, 12, 420, 10);
    g.fillStyle = PALETTE.crowd;
    for (let x = 340; x < 740; x += 14) {
      for (let y = 24; y < 48; y += 11) {
        g.fillRect(x + ((y * 7) % 5), y, 4, 4);
      }
    }
    // Trees dotted where the track leaves room.
    const trees = [[90, 120], [1180, 120], [1215, 430], [90, 600], [700, 660], [95, 210], [1150, 620], [980, 42], [60, 420], [820, 36]];
    for (const [x, y] of trees) {
      g.fillStyle = PALETTE.treeDark;
      g.beginPath(); g.arc(x + 3, y + 4, 17, 0, Math.PI * 2); g.fill();
      g.fillStyle = PALETTE.tree;
      g.beginPath(); g.arc(x, y, 16, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.beginPath(); g.arc(x - 5, y - 5, 6, 0, Math.PI * 2); g.fill();
    }
    // Tire stacks guarding the corners, just clear of the asphalt.
    const tires = [[1008, 372], [1040, 392], [1000, 420], [680, 540], [700, 580]];
    for (const [x, y] of tires) {
      g.fillStyle = PALETTE.tire;
      g.beginPath(); g.arc(x, y, 10, 0, Math.PI * 2); g.fill();
      g.strokeStyle = PALETTE.tireRing;
      g.lineWidth = 2;
      g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.stroke();
    }
  }

  function tracePath(g, offset) {
    g.beginPath();
    SAMPLES.forEach((p, i) => {
      const nx = -Math.sin(p.angle);
      const ny = Math.cos(p.angle);
      const x = p.x + nx * offset;
      const y = p.y + ny * offset;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    });
    g.closePath();
  }

  function drawTrack(g) {
    // Asphalt bed with a darker edge.
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.strokeStyle = PALETTE.asphaltEdge;
    g.lineWidth = HALF_WIDTH * 2 + 12;
    tracePath(g, 0);
    g.stroke();
    g.strokeStyle = PALETTE.asphalt;
    g.lineWidth = HALF_WIDTH * 2;
    tracePath(g, 0);
    g.stroke();
    // Subtle inner shading: a lighter ribbon down the middle.
    g.strokeStyle = PALETTE.asphaltLight;
    g.lineWidth = HALF_WIDTH;
    g.globalAlpha = 0.5;
    tracePath(g, 0);
    g.stroke();
    g.globalAlpha = 1;
    // White edge lines.
    g.strokeStyle = PALETTE.edgeLine;
    g.lineWidth = 2.5;
    tracePath(g, -HALF_WIDTH + 3);
    g.stroke();
    tracePath(g, HALF_WIDTH - 3);
    g.stroke();
    // Yellow dashed centre line.
    g.strokeStyle = PALETTE.centreDash;
    g.lineWidth = 2;
    g.setLineDash([16, 22]);
    tracePath(g, 0);
    g.stroke();
    g.setLineDash([]);
    // Red/white curbs on the tight corners.
    drawCurbs(g);
    // Checkered start/finish line at s = 0.
    drawStartLine(g);
  }

  function drawCurbs(g) {
    const curbAt = (s, side) => {
      const p = pointAtOffset(s, side * (HALF_WIDTH + 1));
      const q = pointAtOffset(s + 26, side * (HALF_WIDTH + 1));
      g.strokeStyle = (Math.floor(s / 26) % 2 === 0) ? PALETTE.curbRed : PALETTE.curbWhite;
      g.lineWidth = 9;
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.lineTo(q.x, q.y);
      g.stroke();
    };
    // Curb stretches sit on the outside of the four corners: the top-right
    // sweeper, the bottom-right hairpin, the S-curves and the top-left turn.
    for (let s = 700; s < 880; s += 26) curbAt(s, 1);
    for (let s = 940; s < 1120; s += 26) curbAt(s, -1);
    for (let s = 1360; s < 1540; s += 26) curbAt(s, 1);
    for (let s = 1880; s < 2050; s += 26) curbAt(s, 1);
  }

  function drawStartLine(g) {
    const p0 = pointAtOffset(0, -HALF_WIDTH);
    const p1 = pointAtOffset(0, HALF_WIDTH);
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy);
    const ux = dx / len;
    const uy = dy / len;
    const px = -uy;
    const py = ux;
    const cell = 8;
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < Math.floor(len / cell); j++) {
        g.fillStyle = (i + j) % 2 === 0 ? PALETTE.startWhite : PALETTE.startBlack;
        const x = p0.x + ux * j * cell + px * i * cell;
        const y = p0.y + uy * j * cell + py * i * cell;
        g.fillRect(x, y, cell, cell);
      }
    }
  }

  function drawSkids(g, skids) {
    g.lineCap = 'round';
    for (const s of skids) {
      g.strokeStyle = `rgba(20, 20, 24, ${0.5 * s.life})`;
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(s.x - Math.cos(s.angle) * 10, s.y - Math.sin(s.angle) * 10);
      g.lineTo(s.x + Math.cos(s.angle) * 10, s.y + Math.sin(s.angle) * 10);
      g.stroke();
    }
  }

  function drawCar(g, car, isPlayer) {
    g.save();
    g.translate(car.x, car.y);
    g.rotate(car.angle);
    // Shadow.
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath();
    g.ellipse(2, 3, CAR.length / 2 + 2, CAR.width / 2 + 2, 0, 0, Math.PI * 2);
    g.fill();
    // Body.
    g.fillStyle = car.color;
    g.beginPath();
    g.roundRect(-CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 6);
    g.fill();
    // Nose stripe and cockpit.
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.fillRect(2, -CAR.width / 2 + 2, 6, CAR.width - 4);
    g.fillStyle = '#1b2432';
    g.beginPath();
    g.roundRect(-4, -CAR.width / 2 + 3, 12, CAR.width - 6, 3);
    g.fill();
    // Rear wing.
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(-CAR.length / 2 - 2, -CAR.width / 2 - 1, 4, CAR.width + 2);
    // Number.
    g.fillStyle = '#fff';
    g.font = 'bold 11px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(car.number), -9, 0);
    // Wheels.
    g.fillStyle = '#101216';
    const wy = CAR.width / 2 + 1;
    for (const [wx, wyy] of [[-11, -wy], [11, -wy], [-11, wy], [11, wy]]) {
      g.fillRect(wx - 4, wyy - 2.5, 8, 5);
    }
    g.restore();
    if (isPlayer) {
      // Marker so the player's car is findable at a glance.
      g.save();
      g.translate(car.x, car.y - 30);
      g.fillStyle = PALETTE.gold;
      g.beginPath();
      g.moveTo(0, 8);
      g.lineTo(-7, -4);
      g.lineTo(7, -4);
      g.closePath();
      g.fill();
      g.restore();
    }
  }

  function panel(g, x, y, w, h) {
    g.fillStyle = PALETTE.panel;
    g.beginPath();
    g.roundRect(x, y, w, h, 10);
    g.fill();
    g.strokeStyle = PALETTE.panelEdge;
    g.lineWidth = 1;
    g.stroke();
  }

  function drawHUD(g, state) {
    const p = state.player;
    // Top-left: lap and position.
    panel(g, 16, 12, 218, 64);
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.fillStyle = PALETTE.muted;
    g.font = '600 12px ' + FONT;
    g.fillText('LAP', 30, 32);
    g.fillStyle = PALETTE.text;
    g.font = 'bold 26px ' + FONT;
    g.fillText(`${Math.min(p.lap, LAPS)} / ${LAPS}`, 30, 60);
    g.fillStyle = p.position === 1 ? PALETTE.gold : PALETTE.text;
    g.font = 'bold 30px ' + FONT;
    g.textAlign = 'right';
    g.fillText(ordinal(p.position), 220, 60);
    g.fillStyle = PALETTE.muted;
    g.font = '600 12px ' + FONT;
    g.fillText(`/ ${state.cars.length}`, 220, 32);
    g.textAlign = 'left';
    // Top-right: speed.
    panel(g, W - 216, 12, 200, 64);
    const kmh = Math.round(Math.abs(p.speed) * KMH);
    g.fillStyle = PALETTE.text;
    g.font = 'bold 34px ' + FONT;
    g.textAlign = 'right';
    g.fillText(`${kmh}`, W - 82, 58);
    g.fillStyle = PALETTE.muted;
    g.font = '600 13px ' + FONT;
    g.fillText('km/h', W - 30, 58);
    // Speed bar under the number.
    g.fillStyle = 'rgba(255,255,255,0.15)';
    g.fillRect(W - 200, 66, 168, 4);
    g.fillStyle = kmh > 200 ? PALETTE.red : PALETTE.green;
    g.fillRect(W - 200, 66, 168 * Math.min(1, kmh / 250), 4);
    g.textAlign = 'left';
    // Bottom-left: lap times.
    panel(g, 16, H - 92, 258, 80);
    g.fillStyle = PALETTE.muted;
    g.font = '600 12px ' + FONT;
    g.fillText('LAP TIME', 30, H - 68);
    g.fillStyle = PALETTE.text;
    g.font = 'bold 20px ' + FONT;
    const running = state.phase === PHASE_RACE || state.phase === PHASE_FINISHED;
    const lapMs = running ? Math.round((state.time - p.lapStart) * 1000) : 0;
    g.fillText(fmtTime(lapMs), 30, H - 42);
    g.fillStyle = PALETTE.muted;
    g.font = '600 12px ' + FONT;
    const last = p.lapTimes[p.lapTimes.length - 1];
    const best = p.lapTimes.length ? Math.min(...p.lapTimes) : null;
    g.fillText(`LAST  ${fmtTime(last)}`, 30, H - 24);
    g.fillText(`BEST  ${fmtTime(best)}`, 150, H - 24);
    // Bottom-right: race progress bar with every car as a dot.
    panel(g, W - 306, H - 92, 290, 80);
    g.fillStyle = PALETTE.muted;
    g.font = '600 12px ' + FONT;
    g.fillText('RACE PROGRESS', W - 292, H - 68);
    const bx = W - 292;
    const bw = 262;
    g.fillStyle = 'rgba(255,255,255,0.15)';
    g.fillRect(bx, H - 52, bw, 4);
    g.fillStyle = PALETTE.gold;
    g.fillRect(bx, H - 52, bw * Math.min(1, p.progress / (LAPS * TRACK_LENGTH)), 4);
    for (const car of state.cars) {
      const fx = bx + bw * Math.min(1, Math.max(0, car.progress / (LAPS * TRACK_LENGTH)));
      g.fillStyle = car.color;
      g.beginPath();
      g.arc(fx, H - 50, car.isPlayer ? 6 : 4, 0, Math.PI * 2);
      g.fill();
      if (car.isPlayer) {
        g.strokeStyle = '#fff';
        g.lineWidth = 1.5;
        g.stroke();
      }
    }
    g.fillStyle = PALETTE.muted;
    g.font = '600 11px ' + FONT;
    g.fillText('YOU', bx, H - 26);
    // Center flash message (lap completed etc.).
    if (state.message) {
      g.fillStyle = PALETTE.gold;
      g.font = 'bold 30px ' + FONT;
      g.textAlign = 'center';
      g.fillText(state.message, W / 2, 120);
      g.textAlign = 'left';
    }
  }

  function drawCountdown(g, state) {
    const n = state.countShown;
    g.fillStyle = 'rgba(10, 14, 20, 0.45)';
    g.fillRect(0, 0, W, H);
    // Starting lights: one more lights up at each count, all green at GO.
    const cx = W / 2;
    const cy = 300;
    for (let i = 0; i < 3; i++) {
      const lit = n > 0 && (3 - n + 1) > i;
      const go = n === 0;
      g.fillStyle = go ? PALETTE.green : lit ? PALETTE.red : '#3a3f4a';
      g.beginPath();
      g.arc(cx - 60 + i * 60, cy, 24, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.25)';
      g.lineWidth = 2;
      g.stroke();
    }
    g.fillStyle = PALETTE.text;
    g.font = 'bold 64px ' + FONT;
    g.textAlign = 'center';
    g.fillText(n === 0 ? 'GO!' : n > 0 ? String(n) : 'READY', cx, 420);
    g.font = '600 16px ' + FONT;
    g.fillStyle = PALETTE.muted;
    g.fillText('Hold UP / W to launch — first to the line after 3 laps wins', cx, 458);
    g.textAlign = 'left';
  }

  function drawTitle(g, state) {
    g.fillStyle = 'rgba(10, 14, 20, 0.55)';
    g.fillRect(0, 0, W, H);
    g.textAlign = 'center';
    g.fillStyle = PALETTE.gold;
    g.font = 'bold 62px ' + FONT;
    g.fillText('SUNSET GRAND PRIX', W / 2, 210);
    g.fillStyle = PALETTE.text;
    g.font = '600 22px ' + FONT;
    g.fillText('Six cars. Three laps. One sunset circuit.', W / 2, 252);
    g.fillStyle = PALETTE.muted;
    g.font = '16px ' + FONT;
    g.fillText('Out-drive five rivals, mind the grass — it eats speed — and mind the curbs.', W / 2, 284);
    g.fillText('UP / W accelerate · DOWN / S brake & reverse · LEFT / RIGHT steer · SPACE handbrake', W / 2, 330);
    g.fillText('P pause · M mute · R restart', W / 2, 356);
    const best = state.bestMs;
    if (best > 0) {
      g.fillStyle = PALETTE.gold;
      g.font = 'bold 18px ' + FONT;
      g.fillText(`YOUR BEST RACE  ${fmtTime(best)}`, W / 2, 398);
    }
    g.fillStyle = PALETTE.text;
    g.font = 'bold 24px ' + FONT;
    const pulse = 0.55 + 0.45 * Math.sin(Date.now() / 280);
    g.globalAlpha = pulse;
    g.fillText('Press ENTER or click to race', W / 2, 460);
    g.globalAlpha = 1;
    g.textAlign = 'left';
  }

  function drawPaused(g) {
    g.fillStyle = 'rgba(10, 14, 20, 0.6)';
    g.fillRect(0, 0, W, H);
    g.fillStyle = PALETTE.text;
    g.font = 'bold 48px ' + FONT;
    g.textAlign = 'center';
    g.fillText('PAUSED', W / 2, 340);
    g.fillStyle = PALETTE.muted;
    g.font = '18px ' + FONT;
    g.fillText('P or ESC to resume · R to restart', W / 2, 380);
    g.textAlign = 'left';
  }

  function drawResults(g, state) {
    const p = state.player;
    g.fillStyle = 'rgba(10, 14, 20, 0.62)';
    g.fillRect(0, 0, W, H);
    panel(g, W / 2 - 300, 120, 600, 430);
    g.textAlign = 'center';
    g.fillStyle = p.position === 1 ? PALETTE.gold : PALETTE.text;
    g.font = 'bold 54px ' + FONT;
    g.fillText(p.position === 1 ? 'YOU WIN!' : `FINISHED ${ordinal(p.position)}`, W / 2, 200);
    g.fillStyle = PALETTE.muted;
    g.font = '600 16px ' + FONT;
    g.fillText(`TOTAL TIME  ${fmtTime(Math.round(p.totalTime * 1000))}`, W / 2, 240);
    g.fillText(`BEST LAP  ${fmtTime(p.lapTimes.length ? Math.min(...p.lapTimes) : null)}`, W / 2, 268);
    // Final standings.
    g.font = 'bold 18px ' + FONT;
    g.fillStyle = PALETTE.text;
    const sorted = [...state.cars].sort((a, b) => a.position - b.position);
    sorted.forEach((car, i) => {
      const y = 312 + i * 30;
      g.fillStyle = car.color;
      g.beginPath();
      g.arc(W / 2 - 190, y - 6, 7, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = car.isPlayer ? PALETTE.gold : PALETTE.text;
      g.textAlign = 'left';
      g.fillText(`${ordinal(i + 1)}  ${car.name}  #${car.number}`, W / 2 - 170, y);
      g.textAlign = 'right';
      g.fillText(car.finished ? fmtTime(Math.round(car.finishTime * 1000)) : `LAP ${Math.min(car.lap, LAPS)}`, W / 2 + 190, y);
    });
    g.textAlign = 'center';
    g.fillStyle = PALETTE.muted;
    g.font = '16px ' + FONT;
    g.fillText('Press R or ENTER to race again', W / 2, 512);
    g.textAlign = 'left';
  }

  return {
    draw(state, screen, bestMs) {
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(scenery, 0, 0);
      drawTrack(ctx);
      drawSkids(ctx, state.skids);
      // Dust puffs.
      for (const p of state.puffs) {
        ctx.fillStyle = `rgba(201, 168, 106, ${0.55 * (p.life / p.max)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 9 * (1.6 - p.life / p.max), 0, Math.PI * 2);
        ctx.fill();
      }
      // Cars furthest back first, so overlaps read correctly.
      const sorted = [...state.cars].sort((a, b) => a.y - b.y);
      for (const car of sorted) drawCar(ctx, car, car.isPlayer);
      if (screen === PHASE_RACE || screen === PHASE_COUNTDOWN || screen === PHASE_PAUSED) {
        drawHUD(ctx, state);
      }
      if (screen === PHASE_COUNTDOWN) drawCountdown(ctx, state);
      else if (screen === PHASE_TITLE) drawTitle(ctx, state);
      else if (screen === PHASE_PAUSED) drawPaused(ctx);
      else if (screen === PHASE_FINISHED) drawResults(ctx, state);
      void bestMs;
    },
  };
}

export { fmtTime, ordinal, BEST_KEY };
