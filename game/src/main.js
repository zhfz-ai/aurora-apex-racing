// Aurora Apex — race director: state machine, player physics, rival field,
// collisions, scoring and the render loop that ties every module together.

import { TRACKS, SEGMENT_LENGTH, ROAD_WIDTH, buildTrack, segmentAt, trackOutline, seededRandom } from './tracks.js';
import { CAR_MODELS, RIVAL_FIELD, drawCar } from './cars.js';
import { drawSkyAndPeaks, drawRoadSegment, drawScenerySprite, drawBoostPadOnRoad, projectPoint, VIEW_WIDTH, VIEW_HEIGHT } from './render-world.js';
import { drawRaceHud, drawMenu, drawCountdown, drawResults, drawPause, formatRaceTime, MENU_LAYOUT } from './hud.js';
import { ParticleField } from './particles.js';
import { RaceAudio } from './audio.js';
import { InputState } from './input.js';

const STEP = 1 / 60;
const MAX_SPEED = SEGMENT_LENGTH / STEP;
const CAMERA_HEIGHT = 1050;
const PLAYER_Z = CAMERA_HEIGHT * 0.84;
const DRAW_DISTANCE = 175;
const FOG_DENSITY = 4.6;
const DIFFICULTIES = [
  { name: 'ROOKIE', factor: 0.935 },
  { name: 'PRO', factor: 1.0 },
  { name: 'LEGEND', factor: 1.042 },
];

const canvas = document.getElementById('race-canvas');
const ctx = canvas.getContext('2d');
const audio = new RaceAudio();
const particles = new ParticleField();
const query = new URLSearchParams(window.location.search);
const shotMode = query.get('shot');

const game = {
  state: 'menu',
  time: 0,
  trackIndex: 0,
  carIndex: 0,
  difficultyIndex: 1,
  track: TRACKS[0],
  segments: [],
  trackLength: 1,
  outline: [],
  skyOffset: 0,
  hillOffset: 0,
  shake: 0,
  countdown: 0,
  lastCountShown: 9,
  finishTimer: 0,
  popups: [],
  player: null,
  rivals: [],
  results: [],
};

function freshPlayer() {
  return {
    progress: 4 * SEGMENT_LENGTH,
    startProgress: 4 * SEGMENT_LENGTH,
    x: 0,
    speed: 0,
    lap: 1,
    lapStartTime: 0,
    lastLapTime: null,
    bestLapTime: null,
    raceTime: 0,
    nitro: 45,
    boosting: false,
    padBoostTimer: 0,
    drifting: false,
    driftAngle: 0,
    driftTime: 0,
    driftChain: 0,
    driftScore: 0,
    crashCooldown: 0,
    finished: false,
    finishTime: null,
    position: 12,
  };
}

function buildRace() {
  game.track = TRACKS[game.trackIndex];
  const built = buildTrack(game.track);
  game.segments = built.segments;
  game.trackLength = built.trackLength;
  game.outline = trackOutline(game.track);
  game.player = freshPlayer();
  const rand = seededRandom(game.track.seed * 7 + 13);
  game.rivals = RIVAL_FIELD.map((rival, i) => {
    const gridSlot = RIVAL_FIELD.length - i;
    const startProgress = game.player.startProgress + gridSlot * 620;
    return {
      ...rival,
      paint: rival,
      progress: startProgress,
      startProgress,
      offset: (i % 2 === 0 ? -0.46 : 0.46) + (rand() - 0.5) * 0.14,
      laneTarget: (rand() - 0.5) * 1.1,
      laneTimer: 2 + rand() * 5,
      speed: 0,
      finished: false,
      finishTime: null,
      lastGapToPlayer: startProgress - game.player.progress,
      wobble: rand() * Math.PI * 2,
    };
  });
  game.popups = [];
  game.shake = 0;
  game.results = [];
  updatePositions();
}

function raceDistanceOf(racer) {
  return racer.progress - racer.startProgress;
}

function allRacers() {
  const playerRow = {
    name: 'YOU', isPlayer: true, paint: CAR_MODELS[game.carIndex],
    distance: game.player.progress, traveled: raceDistanceOf(game.player),
    finished: game.player.finished,
    finishTime: game.player.finishTime, speed: game.player.speed,
  };
  const rivalRows = game.rivals.map((r) => ({
    name: r.name, isPlayer: false, paint: r.paint,
    distance: r.progress, traveled: raceDistanceOf(r), finished: r.finished,
    finishTime: r.finishTime, speed: r.speed,
  }));
  return [playerRow, ...rivalRows].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.distance - a.distance;
  });
}

function updatePositions() {
  const rows = allRacers();
  game.player.position = rows.findIndex((r) => r.isPlayer) + 1;
  return rows;
}

function addPopup(text, sub, color) {
  game.popups.push({ text, sub, color, age: 0 });
  if (game.popups.length > 3) game.popups.shift();
}

function startCountdown() {
  buildRace();
  game.state = 'countdown';
  game.countdown = 3.4;
  game.lastCountShown = 9;
}

function goToMenu() {
  buildRace();
  game.state = 'menu';
  // Attract mode: the field is already rolling behind the menu.
  game.player.progress += game.trackLength * 0.32;
  game.player.speed = MAX_SPEED * 0.7;
  for (const rival of game.rivals) {
    rival.progress += game.trackLength * 0.32 + (Math.random() - 0.5) * 9000;
    rival.speed = MAX_SPEED * 0.68;
  }
}

function handleAction(code, x, y) {
  audio.unlock();
  if (shotMode) return;
  if (code === 'KeyM') { audio.toggleMute(); return; }
  if (game.state === 'menu') {
    if (code === 'Enter' || code === 'Space') startCountdown();
    else if (code === 'Digit1') { game.trackIndex = 0; goToMenu(); }
    else if (code === 'Digit2') { game.trackIndex = 1; goToMenu(); }
    else if (code === 'Digit3') { game.trackIndex = 2; goToMenu(); }
    else if (code === 'KeyQ') { game.carIndex = (game.carIndex + CAR_MODELS.length - 1) % CAR_MODELS.length; goToMenu(); }
    else if (code === 'KeyE') { game.carIndex = (game.carIndex + 1) % CAR_MODELS.length; goToMenu(); }
    else if (code === 'PointerDown') {
      MENU_LAYOUT.trackCards.forEach((card, i) => {
        if (x >= card.x && x <= card.x + card.w && y >= card.y && y <= card.y + card.h) { game.trackIndex = i; goToMenu(); }
      });
      MENU_LAYOUT.carCards.forEach((card, i) => {
        if (x >= card.x && x <= card.x + card.w && y >= card.y && y <= card.y + card.h) { game.carIndex = i; goToMenu(); }
      });
      const s = MENU_LAYOUT.startButton;
      if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) startCountdown();
      const d = MENU_LAYOUT.difficultyButton;
      if (x >= d.x && x <= d.x + d.w && y >= d.y && y <= d.y + d.h) {
        game.difficultyIndex = (game.difficultyIndex + 1) % DIFFICULTIES.length;
      }
    }
  } else if (game.state === 'racing' || game.state === 'countdown') {
    if (code === 'KeyP') game.state = 'paused';
    else if (code === 'KeyR') startCountdown();
    else if (code === 'Escape') goToMenu();
  } else if (game.state === 'paused') {
    if (code === 'KeyP' || code === 'Enter') game.state = 'racing';
    else if (code === 'KeyR') startCountdown();
    else if (code === 'Escape') goToMenu();
  } else if (game.state === 'finished') {
    if (code === 'Enter') startCountdown();
    else if (code === 'Escape') goToMenu();
  }
}

const input = new InputState(canvas, handleAction);

function playerSegment() {
  return segmentAt(game.segments, game.player.progress);
}

function updatePlayerPhysics(dt, autopilot) {
  const player = game.player;
  const car = CAR_MODELS[game.carIndex];
  const seg = playerSegment();
  const speedPercent = player.speed / MAX_SPEED;
  let steer = 0;
  let gas = false;
  let brake = false;
  let wantDrift = false;
  let wantBoost = false;
  if (autopilot) {
    const ahead = segmentAt(game.segments, player.progress + SEGMENT_LENGTH * 26);
    const racingLine = Math.max(-0.62, Math.min(0.62, -ahead.curve * 0.085));
    steer = Math.max(-1, Math.min(1, (racingLine - player.x) * 2.4));
    gas = true;
    wantBoost = Math.abs(ahead.curve) < 1 && player.nitro > 55;
    if (wantBoost) player.nitro = Math.min(100, player.nitro + dt * 9);
  } else {
    steer = input.steer;
    gas = input.gas;
    brake = input.brake;
    wantDrift = input.drift;
    wantBoost = input.boost;
  }
  player.steerInput = steer;
  player.braking = brake && player.speed > 400;
  const wasDrifting = player.drifting;
  player.drifting = wantDrift && Math.abs(steer) > 0.15 && player.speed > MAX_SPEED * 0.42;
  if (player.drifting) {
    player.driftTime += dt;
    player.driftChain = 1 + Math.floor(player.driftTime / 1.1);
    player.driftScore += dt * 130 * player.driftChain;
    player.nitro = Math.min(100, player.nitro + dt * 15);
    player.driftAngle += (steer * 0.34 - player.driftAngle) * Math.min(1, dt * 7);
    particles.driftSmoke(VIEW_WIDTH / 2 - 120, 706, 70);
    particles.driftSmoke(VIEW_WIDTH / 2 + 120, 706, 70);
  } else {
    if (wasDrifting && player.driftTime > 0.9 && game.state === 'racing') {
      player.padBoostTimer = Math.max(player.padBoostTimer, 0.75);
      addPopup('DRIFT BOOST!', `+${Math.round(player.driftTime * 130)} style points`, '#ffb7d5');
      audio.boostIgnite();
    }
    player.driftTime = 0;
    player.driftChain = 0;
    player.driftAngle += (0 - player.driftAngle) * Math.min(1, dt * 6);
  }
  const steerAuthority = dt * 2.35 * Math.max(0.25, speedPercent) * (player.drifting ? 1.45 : 1);
  player.x += steer * steerAuthority;
  player.x -= steerAuthority * speedPercent * seg.curve * 0.30 / car.grip;
  player.x = Math.max(-2.35, Math.min(2.35, player.x));
  const offRoad = Math.abs(player.x) > 1.02;
  player.offRoad = offRoad;
  const wasBoosting = player.boosting;
  player.boosting = wantBoost && player.nitro > 1 && player.speed > MAX_SPEED * 0.25 && game.state !== 'countdown';
  if (player.boosting) {
    player.nitro = Math.max(0, player.nitro - dt * 30);
    if (!wasBoosting && game.state === 'racing') audio.boostIgnite();
    if (Math.random() < 0.75) particles.boostStreak(VIEW_WIDTH, VIEW_HEIGHT);
  }
  if (player.padBoostTimer > 0) player.padBoostTimer -= dt;
  let topSpeed = MAX_SPEED * car.topSpeed;
  if (player.boosting) topSpeed = MAX_SPEED * 1.24;
  else if (player.padBoostTimer > 0) topSpeed = MAX_SPEED * 1.16;
  if (offRoad) topSpeed = Math.min(topSpeed, MAX_SPEED * 0.34);
  const accelRate = MAX_SPEED * 0.21 * car.accel;
  if (gas && game.state !== 'countdown') {
    player.speed += accelRate * dt * (player.boosting ? 1.9 : 1);
  } else if (brake) {
    player.speed -= MAX_SPEED * 0.62 * dt;
    if (player.speed < -MAX_SPEED * 0.16) player.speed = -MAX_SPEED * 0.16;
  } else {
    player.speed -= MAX_SPEED * 0.055 * dt;
  }
  if (player.drifting) player.speed -= MAX_SPEED * 0.045 * dt;
  if (offRoad && player.speed > MAX_SPEED * 0.34) {
    player.speed -= MAX_SPEED * 0.55 * dt;
    game.shake = Math.max(game.shake, 3.2);
    particles.roadDust(VIEW_WIDTH / 2 - 110, 708, 'rgba(190,170,140,');
    particles.roadDust(VIEW_WIDTH / 2 + 110, 708, 'rgba(190,170,140,');
  }
  if (player.speed > topSpeed) player.speed = Math.max(topSpeed, player.speed - MAX_SPEED * 0.4 * dt);
  if (!brake && player.speed < 0) player.speed = Math.min(0, player.speed + MAX_SPEED * 0.3 * dt);
  player.progress += player.speed * dt;
  if (player.progress < 0) player.progress += game.trackLength;
  game.skyOffset += seg.curve * speedPercent * dt * 14;
  game.hillOffset += seg.curve * speedPercent * dt * 46;
  if (player.crashCooldown > 0) player.crashCooldown -= dt;
}

function updateRivalField(dt) {
  const player = game.player;
  const difficulty = DIFFICULTIES[game.difficultyIndex].factor;
  for (const rival of game.rivals) {
    const ahead = segmentAt(game.segments, rival.progress + SEGMENT_LENGTH * 18);
    let target = MAX_SPEED * rival.skill * difficulty;
    target *= 1 - Math.min(0.36, Math.abs(ahead.curve) * 0.048);
    const gap = raceDistanceOf(rival) - raceDistanceOf(player);
    if (game.state === 'racing') {
      if (gap > 16000) target *= 0.972;
      else if (gap < -16000) target *= 1.028;
    }
    // Traffic sense: lift and change lane when running up on someone.
    for (const other of game.rivals) {
      if (other === rival) continue;
      const closing = other.progress - rival.progress;
      if (closing > 0 && closing < 900 && Math.abs(other.offset - rival.offset) < 0.4) {
        target = Math.min(target, other.speed * 1.01);
        rival.laneTarget = other.offset > 0 ? -0.55 : 0.55;
      }
    }
    const playerClosing = player.progress - rival.progress;
    if (playerClosing > 0 && playerClosing < 800 && Math.abs(player.x - rival.offset) < 0.4 && game.state === 'racing') {
      target = Math.min(target, Math.max(player.speed, MAX_SPEED * 0.4));
      rival.laneTarget = player.x > 0 ? -0.6 : 0.6;
    }
    const rate = rival.speed < target ? MAX_SPEED * 0.16 : MAX_SPEED * 0.5;
    rival.speed += Math.max(-rate * dt, Math.min(rate * dt, target - rival.speed));
    rival.laneTimer -= dt;
    if (rival.laneTimer <= 0) {
      rival.laneTimer = 2.5 + Math.random() * 4.5;
      const racingLine = Math.max(-0.62, Math.min(0.62, -ahead.curve * 0.08));
      rival.laneTarget = Math.max(-0.78, Math.min(0.78, racingLine + (Math.random() - 0.5) * 0.7));
    }
    rival.offset += (rival.laneTarget - rival.offset) * Math.min(1, dt * 0.55);
    rival.progress += rival.speed * dt;
    if (!rival.finished && raceDistanceOf(rival) >= game.track.laps * game.trackLength && game.state === 'racing') {
      rival.finished = true;
      rival.finishTime = game.player.raceTime;
    }
  }
}

function resolveCollisions() {
  const player = game.player;
  if (game.state !== 'racing' || player.crashCooldown > 0) return;
  for (const rival of game.rivals) {
    const gap = rival.progress - player.progress;
    const lateral = Math.abs(rival.offset - player.x);
    if (Math.abs(gap) < 430 && lateral < 0.36) {
      if (player.speed > rival.speed) player.speed = rival.speed * 0.80;
      player.x += (player.x < rival.offset ? -1 : 1) * 0.16;
      player.crashCooldown = 0.7;
      game.shake = 9;
      particles.collisionSparks(VIEW_WIDTH / 2 + (rival.offset - player.x) * 260, 640);
      audio.crashThud();
      addPopup('CONTACT!', `${rival.name} holds the line`, '#ff9e7a');
      return;
    }
    if (rival.lastGapToPlayer > 0 && gap <= 0 && lateral >= 0.36 && lateral < 0.66 && player.speed > MAX_SPEED * 0.58) {
      player.nitro = Math.min(100, player.nitro + 13);
      player.driftScore += 50;
      addPopup('NEAR MISS +50', `Threaded past ${rival.name} · nitro charged`, '#7ee8fa');
      audio.nearMissWhoosh();
    }
    rival.lastGapToPlayer = gap;
  }
  const seg = playerSegment();
  for (const sprite of seg.sprites) {
    if (sprite.type === 'gantry' || sprite.type === 'grandstand' || sprite.type === 'lamp') continue;
    if (Math.abs(player.x - sprite.offset) < 0.30 && player.speed > MAX_SPEED * 0.2) {
      player.speed *= 0.42;
      player.x += (player.x < sprite.offset ? -1 : 1) * 0.22;
      player.crashCooldown = 0.8;
      game.shake = 11;
      particles.collisionSparks(VIEW_WIDTH / 2, 650);
      audio.crashThud();
      addPopup('SCRAPE!', 'Trackside furniture wins that one', '#ff9e7a');
      return;
    }
  }
  if (seg.boostPad && seg.boostPad.takenLap !== player.lap && Math.abs(player.x - seg.boostPad.offset) < 0.44 && player.speed > MAX_SPEED * 0.3) {
    seg.boostPad.takenLap = player.lap;
    player.padBoostTimer = 1.15;
    player.nitro = Math.min(100, player.nitro + 26);
    addPopup('BOOST PAD!', 'Corner-exit flame · nitro +26', '#00e5ff');
    audio.boostIgnite();
  }
}

function updateRaceProgress(dt) {
  const player = game.player;
  player.raceTime += dt;
  const distance = raceDistanceOf(player);
  const lapIndex = Math.floor(distance / game.trackLength);
  const newLap = Math.min(game.track.laps, lapIndex + 1);
  if (newLap > player.lap && distance > 0) {
    const lapTime = player.raceTime - player.lapStartTime;
    player.lastLapTime = lapTime;
    if (player.bestLapTime === null || lapTime < player.bestLapTime) player.bestLapTime = lapTime;
    player.lapStartTime = player.raceTime;
    player.lap = newLap;
    if (newLap === game.track.laps) {
      addPopup('FINAL LAP!', `Last lap ${formatRaceTime(lapTime)} · bring it home`, '#ffcf3f');
      audio.lapJingle(true);
    } else {
      addPopup(`LAP ${newLap}/${game.track.laps}`, `Last lap ${formatRaceTime(lapTime)}`, '#ffffff');
      audio.lapJingle(false);
    }
  }
  if (!player.finished && distance >= game.track.laps * game.trackLength) {
    player.finished = true;
    player.finishTime = player.raceTime;
    const lapTime = player.raceTime - player.lapStartTime;
    if (player.bestLapTime === null || lapTime < player.bestLapTime) player.bestLapTime = lapTime;
    updatePositions();
    game.results = allRacers().map((row) => {
      const remaining = game.track.laps * game.trackLength - row.traveled;
      const estimate = row.finished ? row.finishTime : player.raceTime + remaining / Math.max(4200, row.speed);
      return { ...row, timeText: formatRaceTime(estimate) };
    });
    game.state = 'finished';
    game.finishTimer = 0;
    particles.confettiBurst(VIEW_WIDTH);
    audio.finishFanfare();
  }
  updatePositions();
}

function stepSimulation(dt) {
  game.time += dt;
  for (const popup of game.popups) popup.age += dt;
  game.popups = game.popups.filter((p) => p.age < 1.9);
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 26);
  if (game.track.ambient !== 'aurora' && Math.random() < 0.35) {
    particles.ambientPetal(VIEW_WIDTH, game.track.ambient);
  }
  particles.update(dt);
  if (game.state === 'menu') {
    updatePlayerPhysics(dt, true);
    updateRivalField(dt);
  } else if (game.state === 'countdown') {
    game.countdown -= dt;
    const shown = Math.ceil(game.countdown - 0.4);
    if (shown !== game.lastCountShown && shown >= 0 && shown <= 3) {
      game.lastCountShown = shown;
      audio.countdownBeep(shown === 0);
    }
    if (game.countdown <= 0.4) {
      game.state = 'racing';
      addPopup('GO!', 'Brake early · drift to charge nitro', '#2eff7a');
    }
  } else if (game.state === 'racing') {
    updatePlayerPhysics(dt, false);
    updateRivalField(dt);
    resolveCollisions();
    updateRaceProgress(dt);
  } else if (game.state === 'finished') {
    game.finishTimer += dt;
    updatePlayerPhysics(dt, true);
    updateRivalField(dt);
    if (game.finishTimer < 2.2 && Math.random() < 0.08) particles.confettiBurst(VIEW_WIDTH);
  }
  const speed01 = Math.abs(game.player.speed) / MAX_SPEED;
  const gearBand = (speed01 * 5) % 1;
  const rpm01 = game.state === 'countdown'
    ? (input.gas ? 0.75 + Math.sin(game.time * 31) * 0.12 : 0.16)
    : 0.18 + gearBand * 0.72 * Math.min(1, speed01 + 0.25);
  audio.setEngine(rpm01, input.gas || game.state === 'menu' ? 1 : 0.25, game.state === 'racing' || game.state === 'menu');
  audio.setSkid(game.player.drifting ? 1 : game.player.offRoad && speed01 > 0.4 ? 0.45 : 0);
  audio.updateMusic(dt, game.state === 'racing');
}

function assignRivalsToSegments() {
  for (const seg of game.segments) seg.cars.length = 0;
  for (const rival of game.rivals) {
    const seg = segmentAt(game.segments, rival.progress);
    const percent = ((rival.progress % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH / SEGMENT_LENGTH;
    seg.cars.push({ rival, percent });
  }
}

function renderWorld() {
  const player = game.player;
  const track = game.track;
  drawSkyAndPeaks(ctx, track, game.skyOffset, game.hillOffset, game.time);
  assignRivalsToSegments();
  const cameraDepth = player.boosting || player.padBoostTimer > 0 ? 0.74 : 0.84;
  const playerZPos = ((player.progress % game.trackLength) + game.trackLength) % game.trackLength;
  const cameraZ = ((playerZPos - PLAYER_Z) % game.trackLength + game.trackLength) % game.trackLength;
  const baseSegment = segmentAt(game.segments, cameraZ);
  const basePercent = (((cameraZ % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerSeg = playerSegment();
  const playerPercent = (((player.progress % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerY = playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * playerPercent;
  let maxY = VIEW_HEIGHT;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);
  const shakeX = game.shake ? (Math.random() - 0.5) * game.shake : 0;
  const shakeY = game.shake ? (Math.random() - 0.5) * game.shake * 0.7 : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const seg = game.segments[(baseSegment.index + n) % game.segments.length];
    seg.looped = seg.index < baseSegment.index;
    seg.fog = Math.pow(n / DRAW_DISTANCE, 2) * (FOG_DENSITY / 5);
    seg.clip = maxY;
    const camZ = cameraZ - (seg.looped ? game.trackLength : 0);
    projectPoint(seg.p1, player.x * ROAD_WIDTH - x, CAMERA_HEIGHT + playerY, camZ, cameraDepth);
    projectPoint(seg.p2, player.x * ROAD_WIDTH - x - dx, CAMERA_HEIGHT + playerY, camZ, cameraDepth);
    x += dx;
    dx += seg.curve;
    if (seg.p1.camera.z <= cameraDepth || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    drawRoadSegment(ctx, track, seg, seg.p1.screen.x, seg.p1.screen.y, seg.p1.screen.w, seg.p2.screen.x, seg.p2.screen.y, seg.p2.screen.w);
    if (seg.boostPad && seg.boostPad.takenLap !== player.lap && n > 6 && seg.p1.screen.w < 430) {
      drawBoostPadOnRoad(ctx, seg.p1.screen.x, seg.p1.screen.y, seg.p1.screen.w, seg.boostPad.offset, game.time);
    }
    if (seg.fog > 0.02) {
      ctx.globalAlpha = Math.min(0.92, seg.fog);
      ctx.fillStyle = track.fog;
      ctx.fillRect(0, seg.p2.screen.y, VIEW_WIDTH, seg.p1.screen.y - seg.p2.screen.y);
      ctx.globalAlpha = 1;
    }
    maxY = seg.p1.screen.y;
  }
  const lights = game.state === 'countdown'
    ? Math.max(0, Math.min(3, Math.ceil(game.countdown - 0.4) === 0 ? 4 : 4 - Math.ceil(game.countdown - 0.4)))
    : null;
  for (let n = DRAW_DISTANCE - 1; n >= 0; n--) {
    const seg = game.segments[(baseSegment.index + n) % game.segments.length];
    for (const sprite of seg.sprites) {
      const scale = seg.p1.screen.scale;
      const destX = seg.p1.screen.x + scale * sprite.offset * ROAD_WIDTH * VIEW_WIDTH / 2;
      const destY = seg.p1.screen.y;
      if (destY <= 0 || destX < -500 || destX > VIEW_WIDTH + 500) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, VIEW_WIDTH, seg.clip);
      ctx.clip();
      const effectiveHalfW = sprite.type === 'gantry' || sprite.type === 'grandstand'
        ? seg.p1.screen.w : seg.p1.screen.w * 0.44;
      drawScenerySprite(ctx, sprite, destX, destY, effectiveHalfW, track, game.time, lights);
      ctx.restore();
    }
    for (const entry of seg.cars) {
      const rival = entry.rival;
      const scale = seg.p1.screen.scale + (seg.p2.screen.scale - seg.p1.screen.scale) * entry.percent;
      const destX = seg.p1.screen.x + (seg.p2.screen.x - seg.p1.screen.x) * entry.percent
        + scale * rival.offset * ROAD_WIDTH * VIEW_WIDTH / 2;
      const destY = seg.p1.screen.y + (seg.p2.screen.y - seg.p1.screen.y) * entry.percent;
      const carW = scale * 400 * VIEW_WIDTH / 2;
      if (carW < 7 || destY <= 0) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, VIEW_WIDTH, seg.clip);
      ctx.clip();
      const braking = Math.abs(segmentAt(game.segments, rival.progress + SEGMENT_LENGTH * 14).curve) >= 4;
      drawCar(ctx, destX, destY, carW, rival.paint, {
        lean: Math.sin(game.time * 2 + rival.wobble) * 0.25,
        braking,
        name: carW > 62 ? rival.name : null,
      });
      ctx.restore();
    }
  }
  ctx.restore();
  // Hero car, bottom centre, leaning and sliding with the driver inputs
  const speed01 = Math.abs(player.speed) / MAX_SPEED;
  const bounce = Math.sin(game.time * (18 + speed01 * 26)) * (1.2 + speed01 * 2.4) * (player.offRoad ? 2.2 : 1);
  const heroX = VIEW_WIDTH / 2 + (player.steerInput || 0) * 22 + player.driftAngle * 130;
  const heroY = 694 - Math.abs(bounce);
  drawCar(ctx, heroX, heroY, 356, CAR_MODELS[game.carIndex], {
    lean: player.steerInput || 0,
    braking: player.braking,
    boosting: player.boosting || player.padBoostTimer > 0,
    flamePhase: game.time,
    driftAngle: player.driftAngle * 0.55,
  });
  particles.draw(ctx);
}

function hudState() {
  const player = game.player;
  const rows = updatePositions();
  const leaderDistance = rows[0].distance;
  const towerRows = rows.slice(0, 6);
  if (player.position > 6) towerRows[5] = rows[player.position - 1];
  const standings = towerRows.map((row) => ({
    place: rows.indexOf(row) + 1,
    name: row.name,
    isPlayer: row.isPlayer,
    color: row.paint.body,
    gap: row === rows[0] ? 'LEADER' : `+${((leaderDistance - row.distance) / 9200).toFixed(1)}s`,
  }));
  const minimapDots = game.rivals.map((rival) => {
    const frac = (((rival.progress % game.trackLength) + game.trackLength) % game.trackLength) / game.trackLength;
    const point = game.outline[Math.floor(frac * (game.outline.length - 1))];
    return { x: point.x, y: point.y, color: rival.body, isPlayer: false };
  });
  const playerFrac = (((player.progress % game.trackLength) + game.trackLength) % game.trackLength) / game.trackLength;
  const playerPoint = game.outline[Math.floor(playerFrac * (game.outline.length - 1))];
  minimapDots.push({ x: playerPoint.x, y: playerPoint.y, color: CAR_MODELS[game.carIndex].body, isPlayer: true });
  return {
    track: game.track,
    lap: player.lap,
    totalLaps: game.track.laps,
    position: player.position,
    fieldSize: game.rivals.length + 1,
    raceTime: player.raceTime,
    bestLapTime: player.bestLapTime,
    standings,
    speedKmh: Math.abs(player.speed) / MAX_SPEED * 318,
    speed01: Math.abs(player.speed) / MAX_SPEED,
    nitro: player.nitro,
    boosting: player.boosting,
    driftChain: player.driftChain,
    driftScore: player.driftScore,
    outline: game.outline,
    minimapDots,
    popups: game.popups,
    wrongWay: player.speed < -600,
  };
}

function renderFrame() {
  renderWorld();
  if (game.state === 'menu') {
    drawMenu(ctx, {
      trackIndex: game.trackIndex,
      carIndex: game.carIndex,
      difficulty: DIFFICULTIES[game.difficultyIndex].name,
    });
  } else {
    drawRaceHud(ctx, hudState());
    if (game.state === 'countdown') {
      const shown = Math.max(0, Math.ceil(game.countdown - 0.4));
      drawCountdown(ctx, shown, `${game.track.name} · ${game.track.laps} LAPS`);
    } else if (game.state === 'paused') {
      drawPause(ctx);
    } else if (game.state === 'finished') {
      drawResults(ctx, {
        track: game.track,
        carName: CAR_MODELS[game.carIndex].name,
        position: game.player.position,
        bestLapTime: game.player.bestLapTime,
        driftScore: game.player.driftScore,
        results: game.results,
      });
    }
  }
}

// Screenshot staging: ?shot=cover|drift|grid|final poses a real race moment
// (same renderer, same physics state) so captures show the game itself.
function stageShot(name) {
  if (name === 'drift') { game.trackIndex = 1; game.carIndex = 1; }
  else if (name === 'grid') { game.trackIndex = 2; game.carIndex = 2; }
  else { game.trackIndex = 0; game.carIndex = 0; }
  buildRace();
  const player = game.player;
  const placeRivalsAround = (aheadGaps, behindGaps) => {
    game.rivals.forEach((rival, i) => {
      const gap = i < aheadGaps.length ? aheadGaps[i] : -(behindGaps[i - aheadGaps.length] || 9000 + i * 1400);
      rival.progress = player.progress + gap;
      rival.speed = MAX_SPEED * 0.9;
      rival.offset = [-0.48, 0.42, -0.12, 0.62, -0.66, 0.15][i % 6];
    });
  };
  if (name === 'cover') {
    game.state = 'racing';
    player.progress = player.startProgress + game.trackLength + (game.trackLength - 34 * SEGMENT_LENGTH);
    player.lap = 2;
    player.x = 0.30;
    player.speed = MAX_SPEED * 0.94;
    player.nitro = 68;
    player.boosting = true;
    player.raceTime = 47.6;
    player.bestLapTime = 23.4;
    player.steerInput = -0.2;
    placeRivalsAround([1500, 3100, 5400, 8600, 12800], [2400, 5200, 8400, 12100, 16800, 22400]);
    for (let i = 0; i < 26; i++) particles.boostStreak(VIEW_WIDTH, VIEW_HEIGHT);
    particles.update(0.08);
    addPopup('LAP 2/3', 'Gantry ahead · nitro burning', '#ffffff');
  } else if (name === 'drift') {
    game.state = 'racing';
    let hairpin = 120;
    let strongest = 0;
    game.segments.forEach((seg, i) => {
      if (i > 80 && i < game.segments.length - 160 && Math.abs(seg.curve) > strongest) {
        strongest = Math.abs(seg.curve);
        hairpin = i;
      }
    });
    player.progress = player.startProgress + game.trackLength + hairpin * SEGMENT_LENGTH;
    player.lap = 2;
    player.x = 0.34;
    player.speed = MAX_SPEED * 0.71;
    player.nitro = 54;
    player.drifting = true;
    player.driftAngle = -0.30;
    player.driftChain = 3;
    player.driftScore = 486;
    player.raceTime = 52.8;
    player.bestLapTime = 25.1;
    player.steerInput = -0.9;
    placeRivalsAround([2100, 5200, 9800], [3000, 6600, 10800, 15400, 20600, 26100, 31800, 37900]);
    for (let i = 0; i < 46; i++) {
      particles.driftSmoke(VIEW_WIDTH / 2 - 130 + Math.random() * 60, 700 - Math.random() * 26, 90);
      particles.driftSmoke(VIEW_WIDTH / 2 + 110 + Math.random() * 60, 700 - Math.random() * 26, 90);
    }
    particles.update(0.12);
    addPopup('DRIFT x3', 'Smoke, angle, nitro charging', '#ffb7d5');
  } else if (name === 'grid') {
    game.state = 'countdown';
    game.countdown = 2.4;
    player.speed = 0;
    player.nitro = 45;
    player.raceTime = 0;
  } else if (name === 'results') {
    game.state = 'finished';
    player.progress = player.startProgress + game.track.laps * game.trackLength + 2600;
    player.lap = 3;
    player.speed = MAX_SPEED * 0.55;
    player.raceTime = 69.8;
    player.bestLapTime = 22.7;
    player.driftScore = 1240;
    player.finished = true;
    player.finishTime = 69.8;
    placeRivalsAround([], [1800, 4200, 7100, 10400, 14200, 18500, 23300, 28600, 34400, 40700, 47500]);
    game.rivals.forEach((rival, i) => {
      rival.finished = i < 5;
      rival.finishTime = 70.4 + i * 1.35;
    });
    game.results = allRacers().map((row) => ({
      ...row,
      timeText: formatRaceTime(row.finished ? row.finishTime : 69.8 + (game.track.laps * game.trackLength - row.traveled) / 9200),
    }));
    particles.confettiBurst(VIEW_WIDTH);
    particles.update(0.9);
  } else if (name === 'final') {
    game.state = 'racing';
    player.progress = player.startProgress + game.trackLength * 2 + game.trackLength * 0.46;
    player.lap = 3;
    player.x = 0.22;
    player.speed = MAX_SPEED * 0.88;
    player.nitro = 82;
    player.raceTime = 71.3;
    player.bestLapTime = 22.9;
    player.steerInput = -0.35;
    placeRivalsAround([1400, 3300], [2100, 5600, 9200, 13800, 19000, 24800, 31200, 38100, 45600]);
    addPopup('FINAL LAP!', 'P3 · two cars to hunt · nitro full', '#ffcf3f');
  }
  game.time = 12.5;
  updatePositions();
}

if (shotMode) stageShot(shotMode);
else goToMenu();

let lastTimestamp = performance.now();
let accumulator = 0;
function frameLoop(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  if (!shotMode) {
    accumulator += dt;
    while (accumulator >= STEP) {
      if (game.state !== 'paused') stepSimulation(STEP);
      accumulator -= STEP;
    }
  }
  renderFrame();
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
