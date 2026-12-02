// Car models that genuinely drive differently, the rival field, and the
// vector rear-view car painter (silhouette first: wing, haunches, wheels).

export const CAR_MODELS = [
  {
    id: 'falcon', name: 'FALCON GT', blurb: 'Balanced · honest brakes',
    topSpeed: 1.0, accel: 1.0, grip: 1.0, drift: 1.0,
    body: '#ffcf3f', bodyDark: '#d99a12', accent: '#14213d', wing: 1.0, haunch: 1.0,
  },
  {
    id: 'bruiser', name: 'BRUISER V8', blurb: 'Top speed · heavy tail',
    topSpeed: 1.07, accel: 0.88, grip: 0.86, drift: 1.25,
    body: '#e63b4e', bodyDark: '#9e1f30', accent: '#1a1a22', wing: 0.72, haunch: 1.22,
  },
  {
    id: 'dart', name: 'DART S', blurb: 'Launch + grip · short legs',
    topSpeed: 0.95, accel: 1.22, grip: 1.18, drift: 0.85,
    body: '#19c8b9', bodyDark: '#0d8a80', accent: '#f4fbff', wing: 1.28, haunch: 0.86,
  },
];

export const RIVAL_FIELD = [
  { name: 'VEX', body: '#8b5cf6', bodyDark: '#5b34b8', accent: '#ffe45e', skill: 0.985 },
  { name: 'MIRA', body: '#ff7ab6', bodyDark: '#c74a86', accent: '#ffffff', skill: 0.978 },
  { name: 'KODA', body: '#3fa7ff', bodyDark: '#1f6fc4', accent: '#0b1c2c', skill: 0.972 },
  { name: 'JUNO', body: '#7ee081', bodyDark: '#3f9e4d', accent: '#12351a', skill: 0.966 },
  { name: 'ORIN', body: '#ff8c42', bodyDark: '#c45a1a', accent: '#2c1608', skill: 0.960 },
  { name: 'SABLE', body: '#2b2f3a', bodyDark: '#14161e', accent: '#00e5ff', skill: 0.954 },
  { name: 'PIKE', body: '#f2f2f2', bodyDark: '#b8bcc4', accent: '#e63b4e', skill: 0.948 },
  { name: 'RUE', body: '#ffd23f', bodyDark: '#c79a12', accent: '#3a2a00', skill: 0.942 },
  { name: 'TALO', body: '#4dd0e1', bodyDark: '#22879a', accent: '#08303a', skill: 0.936 },
  { name: 'IVY', body: '#a3d653', bodyDark: '#6f9e2e', accent: '#1e3308', skill: 0.930 },
  { name: 'NOX', body: '#5a6b8a', bodyDark: '#36435c', accent: '#ffcf3f', skill: 0.924 },
];

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Draws a car from behind. (x, y) is the ground contact centre, w the width.
// opts: lean (-1..1 steering), braking, boosting, flamePhase, name plate.
export function drawCar(ctx, x, y, w, paint, opts = {}) {
  const h = w * 0.46;
  const lean = (opts.lean || 0) * w * 0.03;
  const wing = paint.wing || 1;
  const haunch = paint.haunch || 1;
  ctx.save();
  ctx.translate(x, y);
  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.02, w * 0.54, h * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(lean, 0);
  if (opts.driftAngle) ctx.rotate(opts.driftAngle);
  // Rear wing on twin pylons
  ctx.fillStyle = '#10131c';
  ctx.fillRect(-w * 0.16, -h * 0.98, w * 0.05, h * 0.34);
  ctx.fillRect(w * 0.11, -h * 0.98, w * 0.05, h * 0.34);
  const wingW = w * 0.92 * wing;
  const gradWing = ctx.createLinearGradient(0, -h * 1.12, 0, -h * 0.94);
  gradWing.addColorStop(0, paint.accent);
  gradWing.addColorStop(1, '#10131c');
  ctx.fillStyle = gradWing;
  roundedRect(ctx, -wingW / 2, -h * 1.12, wingW, h * 0.17, h * 0.06);
  ctx.fill();
  ctx.fillStyle = paint.body;
  ctx.fillRect(-wingW / 2, -h * 1.12, w * 0.035, h * 0.17);
  ctx.fillRect(wingW / 2 - w * 0.035, -h * 1.12, w * 0.035, h * 0.17);
  // Wheels with hub detail
  for (const side of [-1, 1]) {
    const wx = side * w * 0.40 * haunch;
    ctx.fillStyle = '#0a0c11';
    roundedRect(ctx, wx - w * 0.085, -h * 0.52, w * 0.17, h * 0.52, w * 0.05);
    ctx.fill();
    ctx.fillStyle = '#2c3242';
    ctx.beginPath();
    ctx.ellipse(wx, -h * 0.20, w * 0.045, h * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = paint.accent;
    ctx.beginPath();
    ctx.ellipse(wx, -h * 0.20, w * 0.018, h * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Main body with haunches
  const gradBody = ctx.createLinearGradient(0, -h * 0.95, 0, 0);
  gradBody.addColorStop(0, paint.body);
  gradBody.addColorStop(0.55, paint.body);
  gradBody.addColorStop(1, paint.bodyDark);
  ctx.fillStyle = gradBody;
  ctx.beginPath();
  ctx.moveTo(-w * 0.50 * haunch, -h * 0.08);
  ctx.quadraticCurveTo(-w * 0.52 * haunch, -h * 0.52, -w * 0.38, -h * 0.62);
  ctx.lineTo(-w * 0.30, -h * 0.92);
  ctx.quadraticCurveTo(0, -h * 1.02, w * 0.30, -h * 0.92);
  ctx.lineTo(w * 0.38, -h * 0.62);
  ctx.quadraticCurveTo(w * 0.52 * haunch, -h * 0.52, w * 0.50 * haunch, -h * 0.08);
  ctx.quadraticCurveTo(0, h * 0.04, -w * 0.50 * haunch, -h * 0.08);
  ctx.fill();
  // Cabin glass + helmet
  ctx.fillStyle = '#0e2233';
  ctx.beginPath();
  ctx.moveTo(-w * 0.26, -h * 0.66);
  ctx.quadraticCurveTo(-w * 0.22, -h * 0.94, 0, -h * 0.96);
  ctx.quadraticCurveTo(w * 0.22, -h * 0.94, w * 0.26, -h * 0.66);
  ctx.quadraticCurveTo(0, -h * 0.58, -w * 0.26, -h * 0.66);
  ctx.fill();
  ctx.fillStyle = 'rgba(160,225,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(-w * 0.09, -h * 0.82, w * 0.10, h * 0.07, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = paint.accent;
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.78, w * 0.075, h * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Centre stripe
  ctx.fillStyle = paint.accent;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.moveTo(-w * 0.055, -h * 0.60);
  ctx.lineTo(w * 0.055, -h * 0.60);
  ctx.lineTo(w * 0.075, -h * 0.16);
  ctx.lineTo(-w * 0.075, -h * 0.16);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  // Tail light bar (flares under braking)
  const brakeGlow = opts.braking ? 1 : 0.55;
  ctx.shadowColor = '#ff2244';
  ctx.shadowBlur = w * 0.06 * brakeGlow;
  ctx.fillStyle = opts.braking ? '#ff3355' : '#c41e3a';
  roundedRect(ctx, -w * 0.42, -h * 0.50, w * 0.84, h * 0.09, h * 0.04);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Diffuser + exhausts
  ctx.fillStyle = '#10131c';
  roundedRect(ctx, -w * 0.34, -h * 0.20, w * 0.68, h * 0.17, h * 0.04);
  ctx.fill();
  ctx.fillStyle = '#454e63';
  for (let i = -2; i <= 2; i++) ctx.fillRect(i * w * 0.11 - w * 0.012, -h * 0.19, w * 0.024, h * 0.15);
  for (const side of [-1, 1]) {
    const ex = side * w * 0.20;
    ctx.fillStyle = '#c8d2e0';
    ctx.beginPath();
    ctx.ellipse(ex, -h * 0.115, w * 0.035, h * 0.045, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14181f';
    ctx.beginPath();
    ctx.ellipse(ex, -h * 0.115, w * 0.020, h * 0.027, 0, 0, Math.PI * 2);
    ctx.fill();
    if (opts.boosting) {
      const flick = 0.75 + 0.45 * Math.sin((opts.flamePhase || 0) * 40 + side * 2.1);
      const flameLen = h * 0.46 * flick;
      const gradFlame = ctx.createLinearGradient(ex, -h * 0.10, ex, flameLen);
      gradFlame.addColorStop(0, 'rgba(190,245,255,0.95)');
      gradFlame.addColorStop(0.35, 'rgba(0,180,255,0.85)');
      gradFlame.addColorStop(1, 'rgba(255,90,0,0)');
      ctx.fillStyle = gradFlame;
      ctx.beginPath();
      ctx.moveTo(ex - w * 0.045, -h * 0.08);
      ctx.quadraticCurveTo(ex, flameLen, ex + w * 0.045, -h * 0.08);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
  if (opts.name && w > 46) {
    ctx.save();
    ctx.font = `700 ${Math.max(11, w * 0.11)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    const tw = ctx.measureText(opts.name).width + 14;
    ctx.fillStyle = 'rgba(4,10,20,0.62)';
    roundedRect(ctx, x - tw / 2, y - h * 1.42, tw, Math.max(16, w * 0.16), 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(opts.name, x, y - h * 1.42 + Math.max(12, w * 0.125));
    ctx.restore();
  }
}
