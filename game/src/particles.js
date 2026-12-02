// Screen-space particle field: drift smoke, off-road dust, collision
// sparks, boost streaks, finish confetti and track ambience (petals/dust).

export class ParticleField {
  constructor() {
    this.items = [];
  }

  spawn(kind, x, y, vx, vy, life, size, color) {
    if (this.items.length > 700) return;
    this.items.push({ kind, x, y, vx, vy, life, maxLife: life, size, color, spin: (Math.random() - 0.5) * 9 });
  }

  driftSmoke(x, y, spread) {
    this.spawn('smoke', x + (Math.random() - 0.5) * spread, y, (Math.random() - 0.5) * 60, -30 - Math.random() * 50, 0.7 + Math.random() * 0.5, 9 + Math.random() * 14, 'rgba(225,232,240,');
  }

  roadDust(x, y, color) {
    this.spawn('smoke', x + (Math.random() - 0.5) * 90, y, (Math.random() - 0.5) * 120, -20 - Math.random() * 60, 0.5 + Math.random() * 0.4, 12 + Math.random() * 18, color);
  }

  collisionSparks(x, y) {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 90 + Math.random() * 260;
      this.spawn('spark', x, y, Math.cos(a) * sp, Math.sin(a) * sp - 60, 0.3 + Math.random() * 0.35, 2 + Math.random() * 2.5, '#ffd23f');
    }
  }

  boostStreak(width, height) {
    const side = Math.random() < 0.5 ? 0 : 1;
    const x = side ? width + 10 : -10;
    const y = Math.random() * height * 0.8;
    this.spawn('streak', x, y, (side ? -1 : 1) * (700 + Math.random() * 500), 40, 0.32, 2.5, 'rgba(160,240,255,');
  }

  confettiBurst(width) {
    const colors = ['#ffcf3f', '#00e5ff', '#ff2e88', '#7ee081', '#ffffff'];
    for (let i = 0; i < 90; i++) {
      this.spawn('confetti', Math.random() * width, -20 - Math.random() * 160, (Math.random() - 0.5) * 90, 120 + Math.random() * 160, 2.4 + Math.random(), 5 + Math.random() * 6, colors[i % colors.length]);
    }
  }

  ambientPetal(width, kind) {
    const color = kind === 'petals' ? 'rgba(255,183,213,' : 'rgba(255,190,130,';
    this.spawn('petal', Math.random() * width, -12, -30 - Math.random() * 50, 45 + Math.random() * 55, 3.2, 4 + Math.random() * 5, color);
  }

  update(dt) {
    for (const p of this.items) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'spark') p.vy += 520 * dt;
      if (p.kind === 'smoke') { p.size += 46 * dt; p.vx *= 0.98; }
      if (p.kind === 'confetti') { p.vy += 60 * dt; p.x += Math.sin(p.life * 7 + p.spin) * 60 * dt; }
      if (p.kind === 'petal') p.x += Math.sin(p.life * 3 + p.spin) * 36 * dt;
    }
    this.items = this.items.filter((p) => p.life > 0);
  }

  draw(ctx) {
    for (const p of this.items) {
      const t = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'smoke') {
        ctx.fillStyle = p.color + (0.17 * t).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.globalAlpha = t;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size * 2.2, p.size * 0.8);
        ctx.globalAlpha = 1;
      } else if (p.kind === 'streak') {
        ctx.strokeStyle = p.color + (0.55 * t).toFixed(3) + ')';
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.07, p.y - p.vy * 0.07);
        ctx.stroke();
      } else if (p.kind === 'confetti') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.spin * p.life);
        ctx.globalAlpha = Math.min(1, t * 2);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      } else if (p.kind === 'petal') {
        ctx.fillStyle = p.color + (0.75 * t).toFixed(3) + ')';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size, p.size * 0.55, p.spin, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}
