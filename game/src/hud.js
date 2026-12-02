// Interface layer: race HUD (lap, position, speed, nitro, minimap,
// standings), start menu with track/car choice, countdown and results.

import { drawCar, CAR_MODELS } from './cars.js';
import { TRACKS } from './tracks.js';

export const MENU_LAYOUT = {
  trackCards: [0, 1, 2].map((i) => ({ x: 56, y: 252 + i * 86, w: 430, h: 76 })),
  carCards: [0, 1, 2].map((i) => ({ x: 56 + i * 196, y: 528, w: 186, h: 92 })),
  startButton: { x: 56, y: 636, w: 300, h: 56 },
  difficultyButton: { x: 372, y: 636, w: 214, h: 56 },
};

export function formatRaceTime(seconds) {
  if (!isFinite(seconds) || seconds === null || seconds === undefined) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function panel(ctx, x, y, w, h, radius = 14) {
  ctx.fillStyle = 'rgba(5,12,24,0.66)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,220,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function label(ctx, text, x, y, size, color = '#9fd8f2', align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

export function drawMinimap(ctx, outline, dots, x, y, size) {
  panel(ctx, x, y, size + 24, size + 44, 14);
  label(ctx, 'TRACK MAP', x + 12, y + 22, 13, '#9fd8f2');
  const ox = x + 12;
  const oy = y + 32;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  outline.forEach((p, i) => {
    const px = ox + p.x * size;
    const py = oy + p.y * size;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,229,255,0.9)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Finish tick at outline start
  if (outline.length) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + outline[0].x * size - 5, oy + outline[0].y * size - 2, 10, 4);
  }
  for (const dot of dots) {
    ctx.fillStyle = dot.color;
    ctx.strokeStyle = dot.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = dot.isPlayer ? 2.5 : 1;
    ctx.beginPath();
    ctx.arc(ox + dot.x * size, oy + dot.y * size, dot.isPlayer ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

export function drawRaceHud(ctx, state) {
  // Top-left: lap + position, the two numbers the brief demands
  panel(ctx, 22, 20, 292, 118);
  label(ctx, `LAP ${Math.min(state.lap, state.totalLaps)}/${state.totalLaps}`, 40, 62, 34, '#ffffff', 'left', 900);
  label(ctx, `POS ${state.position}/${state.fieldSize}`, 40, 104, 30, '#ffcf3f', 'left', 900);
  label(ctx, formatRaceTime(state.raceTime), 298, 62, 22, '#cfeeff', 'right', 800);
  label(ctx, `BEST ${formatRaceTime(state.bestLapTime)}`, 298, 92, 15, '#9fd8f2', 'right');
  label(ctx, state.track.name, 298, 118, 13, '#7fb8d8', 'right');
  // Top-right: standings tower
  panel(ctx, 1052, 20, 206, 30 + state.standings.length * 24);
  label(ctx, 'STANDINGS', 1068, 46, 14, '#9fd8f2');
  state.standings.forEach((row, i) => {
    const y = 72 + i * 24;
    if (row.isPlayer) {
      ctx.fillStyle = 'rgba(255,207,63,0.22)';
      ctx.beginPath();
      ctx.roundRect(1060, y - 16, 190, 21, 6);
      ctx.fill();
    }
    ctx.fillStyle = row.color;
    ctx.fillRect(1068, y - 11, 12, 12);
    label(ctx, `${row.place}. ${row.name}`, 1088, y, 16, row.isPlayer ? '#ffcf3f' : '#eaf6ff', 'left', row.isPlayer ? 900 : 700);
    label(ctx, row.gap, 1244, y, 14, '#9fd8f2', 'right');
  });
  // Bottom-right: speed readout + rev bar + nitro
  panel(ctx, 972, 556, 286, 144);
  label(ctx, String(Math.round(state.speedKmh)), 1166, 648, 76, '#ffffff', 'right', 900);
  label(ctx, 'km/h', 1242, 648, 20, '#9fd8f2', 'right', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(992, 660, 246, 10, 5);
  ctx.fill();
  const revGrad = ctx.createLinearGradient(992, 0, 1238, 0);
  revGrad.addColorStop(0, '#2eff7a');
  revGrad.addColorStop(0.7, '#ffcf3f');
  revGrad.addColorStop(1, '#ff3355');
  ctx.fillStyle = revGrad;
  ctx.beginPath();
  ctx.roundRect(992, 660, Math.max(8, 246 * Math.min(1, state.speed01)), 10, 5);
  ctx.fill();
  label(ctx, 'NITRO', 992, 694, 14, '#7ee8fa');
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(1052, 682, 186, 14, 7);
  ctx.fill();
  ctx.fillStyle = state.boosting ? '#ffffff' : '#00c8ff';
  ctx.shadowColor = '#00e5ff';
  ctx.shadowBlur = state.nitro > 25 ? 10 : 0;
  ctx.beginPath();
  ctx.roundRect(1052, 682, Math.max(6, 186 * state.nitro / 100), 14, 7);
  ctx.fill();
  ctx.shadowBlur = 0;
  if (state.driftChain > 0) {
    label(ctx, `DRIFT x${state.driftChain}  +${Math.round(state.driftScore)}`, 1242, 540, 24, '#ffb7d5', 'right', 900);
  }
  drawMinimap(ctx, state.outline, state.minimapDots, 22, 516, 140);
  // Centre popups (near miss, lap calls, boost pad)
  state.popups.forEach((popup, i) => {
    const alpha = Math.max(0, 1 - popup.age / 1.8);
    ctx.globalAlpha = alpha;
    label(ctx, popup.text, 640, 196 + i * 44 - popup.age * 18, 38, popup.color || '#ffffff', 'center', 900);
    if (popup.sub) label(ctx, popup.sub, 640, 224 + i * 44 - popup.age * 18, 19, '#cfeeff', 'center', 700);
    ctx.globalAlpha = 1;
  });
  if (state.wrongWay) {
    label(ctx, 'WRONG WAY!', 640, 300, 44, '#ff3355', 'center', 900);
  }
}

export function drawCountdown(ctx, count, trackName) {
  ctx.fillStyle = 'rgba(3,8,18,0.28)';
  ctx.fillRect(0, 0, 1280, 720);
  label(ctx, trackName, 640, 150, 30, '#cfeeff', 'center', 800);
  const text = count > 0 ? String(count) : 'GO!';
  ctx.shadowColor = count > 0 ? '#ff3355' : '#2eff7a';
  ctx.shadowBlur = 34;
  label(ctx, text, 640, 330, count > 0 ? 170 : 150, count > 0 ? '#ffffff' : '#2eff7a', 'center', 900);
  ctx.shadowBlur = 0;
  label(ctx, 'Hold W / ↑ to launch · Space drifts · Shift burns nitro', 640, 386, 20, '#eaf6ff', 'center', 700);
}

export function drawMenu(ctx, state) {
  const shade = ctx.createLinearGradient(0, 0, 760, 0);
  shade.addColorStop(0, 'rgba(3,9,20,0.88)');
  shade.addColorStop(0.78, 'rgba(3,9,20,0.72)');
  shade.addColorStop(1, 'rgba(3,9,20,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 820, 720);
  label(ctx, 'AURORA APEX', 56, 104, 76, '#ffffff', 'left', 900);
  label(ctx, 'NEON FJORD GRAND PRIX', 58, 142, 25, '#00e5ff', 'left', 800);
  label(ctx, '3 laps · 12 cars · drift to charge nitro · brake early, exit fast', 58, 176, 18, '#cfeeff');
  label(ctx, 'CHOOSE YOUR TRACK  (1 / 2 / 3)', 58, 232, 16, '#9fd8f2');
  TRACKS.forEach((track, i) => {
    const card = MENU_LAYOUT.trackCards[i];
    const selected = i === state.trackIndex;
    ctx.fillStyle = selected ? 'rgba(0,120,160,0.55)' : 'rgba(10,22,40,0.72)';
    ctx.beginPath();
    ctx.roundRect(card.x, card.y, card.w, card.h, 14);
    ctx.fill();
    ctx.strokeStyle = selected ? track.edgeA : 'rgba(140,220,255,0.30)';
    ctx.lineWidth = selected ? 3 : 1.5;
    ctx.stroke();
    ctx.fillStyle = track.edgeA;
    ctx.fillRect(card.x, card.y, 10, card.h);
    ctx.fillStyle = track.edgeB;
    ctx.fillRect(card.x + 10, card.y, 5, card.h);
    label(ctx, `${i + 1}. ${track.name}`, card.x + 30, card.y + 34, 26, '#ffffff', 'left', 900);
    label(ctx, track.tagline, card.x + 30, card.y + 60, 16, '#cfeeff');
    label(ctx, `${track.laps} LAPS`, card.x + card.w - 18, card.y + 34, 16, '#ffcf3f', 'right', 800);
  });
  label(ctx, 'CHOOSE YOUR CAR  (Q / E)', 58, 516, 16, '#9fd8f2');
  CAR_MODELS.forEach((car, i) => {
    const card = MENU_LAYOUT.carCards[i];
    const selected = i === state.carIndex;
    ctx.fillStyle = selected ? 'rgba(0,120,160,0.55)' : 'rgba(10,22,40,0.72)';
    ctx.beginPath();
    ctx.roundRect(card.x, card.y, card.w, card.h, 14);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffcf3f' : 'rgba(140,220,255,0.30)';
    ctx.lineWidth = selected ? 3 : 1.5;
    ctx.stroke();
    drawCar(ctx, card.x + card.w / 2, card.y + 52, 104, car, {});
    label(ctx, car.name, card.x + card.w / 2, card.y + 74, 16, '#ffffff', 'center', 900);
    label(ctx, car.blurb, card.x + card.w / 2, card.y + 90, 11.5, '#cfeeff', 'center');
  });
  const start = MENU_LAYOUT.startButton;
  ctx.fillStyle = '#ff2e63';
  ctx.shadowColor = '#ff2e63';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.roundRect(start.x, start.y, start.w, start.h, 16);
  ctx.fill();
  ctx.shadowBlur = 0;
  label(ctx, '▶  START RACE', start.x + start.w / 2, start.y + 38, 27, '#ffffff', 'center', 900);
  const diff = MENU_LAYOUT.difficultyButton;
  panel(ctx, diff.x, diff.y, diff.w, diff.h, 16);
  label(ctx, `RIVALS: ${state.difficulty}`, diff.x + diff.w / 2, diff.y + 36, 19, '#ffcf3f', 'center', 800);
  label(ctx, 'W/↑ gas · S/↓ brake · A D steer · Space drift · Shift nitro · P pause · M mute', 58, 712, 15, '#8fb8d4');
}

export function drawResults(ctx, state) {
  ctx.fillStyle = 'rgba(3,8,18,0.62)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 330, 54, 620, 612, 20);
  const won = state.position === 1;
  label(ctx, won ? '🏆 VICTORY!' : `FINISHED P${state.position}`, 640, 124, 52, won ? '#ffcf3f' : '#ffffff', 'center', 900);
  label(ctx, `${state.track.name} · ${state.carName} · best lap ${formatRaceTime(state.bestLapTime)} · drift +${Math.round(state.driftScore)}`, 640, 156, 17, '#cfeeff', 'center');
  // Podium blocks for the top three
  const podium = state.results.slice(0, 3);
  const slots = [{ x: 470, h: 64 }, { x: 640, h: 96 }, { x: 810, h: 46 }];
  const order = [1, 0, 2];
  order.forEach((resultIdx, slotIdx) => {
    const row = podium[resultIdx];
    if (!row) return;
    const slot = slots[slotIdx];
    ctx.fillStyle = ['#ffcf3f', '#c0c8d4', '#d98a4a'][resultIdx];
    ctx.beginPath();
    ctx.roundRect(slot.x - 72, 302 - slot.h, 144, slot.h, 8);
    ctx.fill();
    label(ctx, String(resultIdx + 1), slot.x, 302 - slot.h + 44, 38, '#14213d', 'center', 900);
    drawCar(ctx, slot.x, 302 - slot.h - 6, 88, row.paint, {});
    label(ctx, row.name, slot.x, 330, 19, row.isPlayer ? '#ffcf3f' : '#ffffff', 'center', 900);
  });
  state.results.forEach((row, i) => {
    const y = 356 + i * 24;
    if (row.isPlayer) {
      ctx.fillStyle = 'rgba(255,207,63,0.20)';
      ctx.beginPath();
      ctx.roundRect(372, y - 17, 536, 22, 6);
      ctx.fill();
    }
    ctx.fillStyle = row.paint.body;
    ctx.fillRect(390, y - 12, 13, 13);
    label(ctx, `${i + 1}. ${row.name}`, 414, y, 17, row.isPlayer ? '#ffcf3f' : '#eaf6ff', 'left', row.isPlayer ? 900 : 700);
    label(ctx, row.timeText, 890, y, 16, '#cfeeff', 'right');
  });
  label(ctx, 'Enter — race again      Esc — back to menu', 640, 652, 18, '#9fd8f2', 'center', 700);
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(3,8,18,0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  label(ctx, 'PAUSED', 640, 330, 64, '#ffffff', 'center', 900);
  label(ctx, 'P resume · R restart · Esc menu', 640, 380, 20, '#cfeeff', 'center');
}
