// Pseudo-3D world painter: sky, aurora, parallax peaks, road ribbons,
// trackside scenery and the finish gantry. Everything is vector-drawn.

import { ROAD_WIDTH, RUMBLE_LENGTH } from './tracks.js';

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const HORIZON_Y = 362;

export function projectPoint(point, cameraX, cameraY, cameraZ, cameraDepth) {
  const dz = point.world.z - cameraZ;
  point.camera.x = point.world.x - cameraX;
  point.camera.y = point.world.y - cameraY;
  point.camera.z = dz;
  point.screen.scale = cameraDepth / Math.max(1, dz);
  point.screen.x = Math.round(VIEW_WIDTH / 2 + point.screen.scale * point.camera.x * VIEW_WIDTH / 2);
  point.screen.y = Math.round(VIEW_HEIGHT / 2 - point.screen.scale * point.camera.y * VIEW_HEIGHT / 2);
  point.screen.w = Math.round(point.screen.scale * ROAD_WIDTH * VIEW_WIDTH / 2);
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

const PEAK_SHAPE = [0, 90, 40, 150, 95, 70, 150, 190, 215, 110, 270, 165, 330, 60, 395, 140, 455, 95, 520, 180, 585, 80, 650, 150, 720, 100, 790, 175, 855, 65, 920, 135, 985, 90, 1050, 185, 1115, 105, 1180, 155, 1240, 75, 1280, 120];

function drawPeakLayer(ctx, color, snowColor, baseY, heightScale, offset) {
  const shift = ((offset % VIEW_WIDTH) + VIEW_WIDTH) % VIEW_WIDTH;
  for (const startX of [-shift, VIEW_WIDTH - shift]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(startX, baseY);
    for (let i = 0; i < PEAK_SHAPE.length; i += 2) {
      ctx.lineTo(startX + PEAK_SHAPE[i], baseY - PEAK_SHAPE[i + 1] * heightScale);
    }
    ctx.lineTo(startX + VIEW_WIDTH, baseY);
    ctx.closePath();
    ctx.fill();
    // Snow caps on the tallest summits
    ctx.fillStyle = snowColor;
    ctx.globalAlpha = 0.85;
    for (let i = 0; i < PEAK_SHAPE.length; i += 2) {
      const h = PEAK_SHAPE[i + 1] * heightScale;
      if (h < 120 * heightScale) continue;
      const px = startX + PEAK_SHAPE[i];
      const py = baseY - h;
      ctx.beginPath();
      ctx.moveTo(px - 16, py + 20);
      ctx.lineTo(px, py);
      ctx.lineTo(px + 16, py + 20);
      ctx.lineTo(px + 6, py + 13);
      ctx.lineTo(px, py + 20);
      ctx.lineTo(px - 7, py + 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function drawAurora(ctx, time) {
  const ribbons = [
    { color: 'rgba(64,255,170,', base: 58, amp: 26, phase: 0 },
    { color: 'rgba(0,210,255,', base: 96, amp: 34, phase: 2.1 },
    { color: 'rgba(190,110,255,', base: 38, amp: 20, phase: 4.2 },
  ];
  for (const r of ribbons) {
    for (let layer = 0; layer < 3; layer++) {
      ctx.fillStyle = r.color + (0.13 - layer * 0.035).toFixed(3) + ')';
      ctx.beginPath();
      for (let x = -40; x <= VIEW_WIDTH + 40; x += 40) {
        const y = r.base + Math.sin(x * 0.006 + time * 0.35 + r.phase) * r.amp + layer * 13;
        if (x === -40) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let x = VIEW_WIDTH + 40; x >= -40; x -= 40) {
        const y = r.base + 54 + layer * 16 + Math.sin(x * 0.006 + time * 0.35 + r.phase + 0.7) * r.amp;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
}

export function drawSkyAndPeaks(ctx, track, skyOffset, hillOffset, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 40);
  grad.addColorStop(0, track.skyTop);
  grad.addColorStop(0.55, track.skyMid);
  grad.addColorStop(1, track.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  // Stars (deterministic scatter, twinkle by index)
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 130; i++) {
    const sx = ((i * 173.3 + skyOffset * 0.15) % VIEW_WIDTH + VIEW_WIDTH) % VIEW_WIDTH;
    const sy = (i * 97.7) % 300;
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(time * 1.3 + i * 1.7));
    ctx.fillRect(sx, sy, i % 7 === 0 ? 2.4 : 1.4, i % 7 === 0 ? 2.4 : 1.4);
  }
  ctx.globalAlpha = 1;
  if (track.ambient === 'aurora') drawAurora(ctx, time);
  // Sun / moon with halo
  const sunX = track.sunX * VIEW_WIDTH - (skyOffset % 60);
  const sunY = track.sunY * VIEW_HEIGHT;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
  halo.addColorStop(0, track.sun);
  halo.addColorStop(0.25, track.skyLow);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 150, sunY - 150, 300, 300);
  ctx.globalAlpha = 1;
  ctx.fillStyle = track.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, track.ambient === 'aurora' ? 26 : 40, 0, Math.PI * 2);
  ctx.fill();
  if (track.ambient === 'aurora') {
    ctx.fillStyle = track.skyMid;
    ctx.beginPath();
    ctx.arc(sunX + 13, sunY - 7, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  drawPeakLayer(ctx, track.farPeak, track.snow, HORIZON_Y + 6, 1.0, hillOffset * 0.35);
  drawPeakLayer(ctx, track.nearPeak, track.snow, HORIZON_Y + 14, 0.58, hillOffset * 0.8 + 420);
  ctx.fillStyle = track.groundDark;
  ctx.fillRect(0, HORIZON_Y, VIEW_WIDTH, VIEW_HEIGHT - HORIZON_Y);
}

export function drawRoadSegment(ctx, track, seg, x1, y1, w1, x2, y2, w2) {
  const band = Math.floor(seg.index / RUMBLE_LENGTH) % 2 === 0;
  ctx.fillStyle = band ? track.groundLight : track.groundDark;
  ctx.fillRect(0, y2, VIEW_WIDTH, y1 - y2);
  const edge = band ? track.edgeA : track.edgeB;
  const r1 = w1 * 1.16;
  const r2 = w2 * 1.16;
  polygon(ctx, x1 - r1, y1, x1 + r1, y1, x2 + r2, y2, x2 - r2, y2, edge);
  polygon(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, band ? track.roadLight : track.roadDark);
  if (seg.index >= 12 && seg.index < 15) {
    // Chequered start/finish line painted across the road
    const cells = 10;
    for (let c = 0; c < cells; c++) {
      const fx1 = x1 - w1 + (2 * w1 * c) / cells;
      const fx2 = x1 - w1 + (2 * w1 * (c + 1)) / cells;
      const gx1 = x2 - w2 + (2 * w2 * c) / cells;
      const gx2 = x2 - w2 + (2 * w2 * (c + 1)) / cells;
      polygon(ctx, fx1, y1, fx2, y1, gx2, y2, gx1, y2, (c + seg.index) % 2 ? '#f5f7fa' : '#11141c');
    }
  } else if (band) {
    for (const laneAt of [-0.34, 0.34]) {
      const lw1 = Math.max(1, w1 * 0.018);
      const lw2 = Math.max(1, w2 * 0.018);
      polygon(ctx, x1 + laneAt * w1 - lw1, y1, x1 + laneAt * w1 + lw1, y1,
        x2 + laneAt * w2 + lw2, y2, x2 + laneAt * w2 - lw2, y2, track.lane);
    }
  }
}

export function drawBoostPadOnRoad(ctx, x, y, roadHalfW, offset, time) {
  const cx = x + offset * roadHalfW;
  const w = roadHalfW * 0.52;
  const h = Math.max(4, roadHalfW * 0.10);
  const pulse = 0.65 + 0.35 * Math.sin(time * 7);
  ctx.save();
  ctx.shadowColor = '#00e5ff';
  ctx.shadowBlur = 18 * pulse;
  ctx.fillStyle = `rgba(0,229,255,${0.75 * pulse})`;
  for (let i = 0; i < 3; i++) {
    const yy = y - i * h * 1.15;
    const shrink = 1 - i * 0.16;
    ctx.beginPath();
    ctx.moveTo(cx - w * shrink, yy);
    ctx.lineTo(cx, yy - h * 1.5 * shrink);
    ctx.lineTo(cx + w * shrink, yy);
    ctx.lineTo(cx + w * 0.55 * shrink, yy);
    ctx.lineTo(cx, yy - h * 0.8 * shrink);
    ctx.lineTo(cx - w * 0.55 * shrink, yy);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawPine(ctx, x, y, w, snowy) {
  const h = w * 2.5;
  ctx.fillStyle = '#3a2a1c';
  ctx.fillRect(x - w * 0.05, y - h * 0.22, w * 0.10, h * 0.22);
  const layers = [[0.52, 0.30], [0.42, 0.58], [0.30, 0.86]];
  for (const [halfW, topAt] of layers) {
    ctx.fillStyle = '#0e3d2e';
    ctx.beginPath();
    ctx.moveTo(x - w * halfW, y - h * (topAt - 0.34));
    ctx.lineTo(x, y - h * topAt);
    ctx.lineTo(x + w * halfW, y - h * (topAt - 0.34));
    ctx.closePath();
    ctx.fill();
    if (snowy) {
      ctx.fillStyle = 'rgba(220,240,250,0.8)';
      ctx.beginPath();
      ctx.moveTo(x - w * halfW * 0.4, y - h * (topAt - 0.13));
      ctx.lineTo(x, y - h * topAt);
      ctx.lineTo(x + w * halfW * 0.4, y - h * (topAt - 0.13));
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawSakuraTree(ctx, x, y, w, time) {
  const h = w * 2.1;
  ctx.strokeStyle = '#2c1e24';
  ctx.lineWidth = Math.max(2, w * 0.09);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + w * 0.08, y - h * 0.4, x - w * 0.05, y - h * 0.62);
  ctx.moveTo(x - w * 0.02, y - h * 0.5);
  ctx.quadraticCurveTo(x - w * 0.3, y - h * 0.66, x - w * 0.42, y - h * 0.8);
  ctx.moveTo(x, y - h * 0.55);
  ctx.quadraticCurveTo(x + w * 0.3, y - h * 0.7, x + w * 0.44, y - h * 0.84);
  ctx.stroke();
  const blobs = [[-0.42, 0.86, 0.34], [0.44, 0.9, 0.36], [0, 1.0, 0.42], [-0.18, 0.74, 0.3], [0.2, 0.76, 0.3]];
  for (const [bx, by, br] of blobs) {
    ctx.fillStyle = '#f2a0c0';
    ctx.beginPath();
    ctx.arc(x + bx * w, y - by * h + Math.sin(time * 1.4 + bx * 9) * w * 0.012, br * w, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,214,232,0.85)';
    ctx.beginPath();
    ctx.arc(x + bx * w - br * w * 0.3, y - by * h - br * w * 0.3, br * w * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGantry(ctx, x, y, roadHalfW, time, lights) {
  const pillarW = Math.max(4, roadHalfW * 0.07);
  const topY = y - roadHalfW * 1.05;
  for (const side of [-1, 1]) {
    const px = x + side * roadHalfW * 1.28;
    ctx.fillStyle = '#1b2233';
    ctx.fillRect(px - pillarW / 2, topY, pillarW, y - topY);
    ctx.fillStyle = side < 0 ? '#00e5ff' : '#ff2e88';
    ctx.fillRect(px - pillarW / 2, topY, pillarW, Math.max(3, roadHalfW * 0.05));
  }
  const bannerH = roadHalfW * 0.34;
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(x - roadHalfW * 1.28, topY, roadHalfW * 2.56, bannerH);
  // Chequered strip along the banner foot
  const cells = 16;
  const cellW = (roadHalfW * 2.56) / cells;
  for (let c = 0; c < cells; c++) {
    ctx.fillStyle = c % 2 ? '#f5f7fa' : '#11141c';
    ctx.fillRect(x - roadHalfW * 1.28 + c * cellW, topY + bannerH * 0.78, cellW, bannerH * 0.22);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.max(10, roadHalfW * 0.20)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FINISH', x, topY + bannerH * 0.40);
  // Start lights hanging under the banner
  if (lights !== undefined && lights !== null) {
    for (let i = 0; i < 3; i++) {
      const lx = x + (i - 1) * roadHalfW * 0.22;
      const ly = topY + bannerH + roadHalfW * 0.10;
      const lit = lights >= 4 ? '#2eff7a' : i < lights ? '#ff3355' : '#2a3040';
      ctx.shadowColor = lit;
      ctx.shadowBlur = i < lights || lights >= 4 ? 16 : 0;
      ctx.fillStyle = lit;
      ctx.beginPath();
      ctx.arc(lx, ly, Math.max(3, roadHalfW * 0.055), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  }
  void time;
}

export function drawScenerySprite(ctx, sprite, x, y, roadHalfW, track, time, lights) {
  const w = roadHalfW * 0.62 * (sprite.scale || 1);
  switch (sprite.type) {
    case 'pine': drawPine(ctx, x, y, w, true); break;
    case 'sakura': drawSakuraTree(ctx, x, y, w, time); break;
    case 'rock': case 'mesaRock': {
      ctx.fillStyle = sprite.type === 'rock' ? '#3d4757' : '#7a4630';
      ctx.beginPath();
      ctx.moveTo(x - w * 0.55, y);
      ctx.lineTo(x - w * 0.30, y - w * 0.62);
      ctx.lineTo(x + w * 0.12, y - w * 0.85);
      ctx.lineTo(x + w * 0.55, y - w * 0.35);
      ctx.lineTo(x + w * 0.48, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.moveTo(x - w * 0.30, y - w * 0.62);
      ctx.lineTo(x + w * 0.12, y - w * 0.85);
      ctx.lineTo(x + w * 0.18, y - w * 0.4);
      ctx.lineTo(x - w * 0.1, y - w * 0.3);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'cactus': {
      ctx.fillStyle = '#1f7a4d';
      const cw = w * 0.20;
      ctx.fillRect(x - cw / 2, y - w * 1.5, cw, w * 1.5);
      ctx.fillRect(x - w * 0.42, y - w * 1.05, w * 0.34, cw * 0.8);
      ctx.fillRect(x - w * 0.42, y - w * 1.35, cw * 0.8, w * 0.42);
      ctx.fillRect(x + w * 0.10, y - w * 0.9, w * 0.34, cw * 0.8);
      ctx.fillRect(x + w * 0.30, y - w * 1.2, cw * 0.8, w * 0.42);
      ctx.fillStyle = '#ff7ab6';
      ctx.beginPath();
      ctx.arc(x, y - w * 1.54, w * 0.07, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'lamp': {
      ctx.fillStyle = '#232a3a';
      ctx.fillRect(x - w * 0.03, y - w * 1.9, w * 0.06, w * 1.9);
      const glow = ctx.createRadialGradient(x, y - w * 1.95, 2, x, y - w * 1.95, w * 0.34);
      glow.addColorStop(0, 'rgba(255,240,190,0.85)');
      glow.addColorStop(1, 'rgba(255,240,190,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - w * 0.34, y - w * 2.29, w * 0.68, w * 0.68);
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.arc(x, y - w * 1.95, Math.max(2, w * 0.075), 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'lantern': {
      ctx.fillStyle = '#4a4458';
      ctx.fillRect(x - w * 0.07, y - w * 0.95, w * 0.14, w * 0.95);
      ctx.fillStyle = '#ffd9a0';
      ctx.shadowColor = '#ffb347';
      ctx.shadowBlur = 14;
      ctx.fillRect(x - w * 0.17, y - w * 1.32, w * 0.34, w * 0.38);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#2c2838';
      ctx.beginPath();
      ctx.moveTo(x - w * 0.30, y - w * 1.32);
      ctx.lineTo(x, y - w * 1.58);
      ctx.lineTo(x + w * 0.30, y - w * 1.32);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'sign': {
      ctx.fillStyle = '#2a3040';
      ctx.fillRect(x - w * 0.035, y - w * 1.1, w * 0.07, w * 1.1);
      ctx.fillStyle = track.edgeA;
      ctx.fillRect(x - w * 0.42, y - w * 1.55, w * 0.84, w * 0.48);
      ctx.fillStyle = '#0b1220';
      ctx.font = `900 ${Math.max(8, w * 0.34)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('APEX', x, y - w * 1.30);
      break;
    }
    case 'chevron': {
      ctx.fillStyle = '#2a3040';
      ctx.fillRect(x - w * 0.035, y - w * 0.9, w * 0.07, w * 0.9);
      ctx.fillStyle = '#f5f7fa';
      ctx.fillRect(x - w * 0.55, y - w * 1.45, w * 1.1, w * 0.58);
      ctx.fillStyle = '#e63b4e';
      const dir = sprite.dir || 1;
      for (let i = 0; i < 3; i++) {
        const cx = x + dir * (i - 1) * w * 0.30;
        ctx.beginPath();
        ctx.moveTo(cx - dir * w * 0.10, y - w * 1.38);
        ctx.lineTo(cx + dir * w * 0.12, y - w * 1.16);
        ctx.lineTo(cx - dir * w * 0.10, y - w * 0.94);
        ctx.lineTo(cx - dir * w * 0.02, y - w * 1.16);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'grandstand': {
      const gw = w * 2.1;
      const gh = w * 1.15;
      ctx.fillStyle = '#1c2436';
      ctx.fillRect(x - gw / 2, y - gh, gw, gh);
      for (let row = 0; row < 5; row++) {
        for (let seat = 0; seat < 22; seat++) {
          const hue = (row * 47 + seat * 31) % 360;
          ctx.fillStyle = `hsl(${hue},70%,62%)`;
          ctx.fillRect(x - gw / 2 + 6 + seat * (gw - 12) / 22, y - gh + 10 + row * gh * 0.15, Math.max(2, gw * 0.022), Math.max(2, gh * 0.07));
        }
      }
      ctx.fillStyle = '#141c2e';
      ctx.beginPath();
      ctx.moveTo(x - gw * 0.56, y - gh);
      ctx.lineTo(x, y - gh * 1.24);
      ctx.lineTo(x + gw * 0.56, y - gh);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = track.edgeB;
      ctx.fillRect(x - gw * 0.56, y - gh - 3, gw * 1.12, Math.max(3, gh * 0.045));
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.max(9, w * 0.30)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('AURORA APEX', x, y - gh * 0.16);
      break;
    }
    case 'gantry': drawGantry(ctx, x, y, roadHalfW, time, lights); break;
    default: break;
  }
}
