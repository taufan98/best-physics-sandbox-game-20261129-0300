// Crashyard entry point: canvas setup, the game loop, shot mode for
// screenshots, and the grab spring that lets the player drag parts around.
import { VIEW, STEP } from './config.js';
import { createWorld, buildDemoScene, updateWorld } from './world.js';
import { createSound } from './sound.js';
import { attachInput, toolbarActions } from './input.js';
import { renderGame } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

const sound = createSound();
const game = {
  world: createWorld(),
  sound,
  selected: 'beamWood',
  uiRegions: [],
  ghost: null,
  hover: null,
  flash: null,
};
game.world.sound = sound;
buildDemoScene(game.world);

const actions = toolbarActions(game);
attachInput(canvas, game);

function resizeCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

/** The grab spring: pull the grabbed particle toward the mouse each step. */
function applyGrab(world, dt) {
  const grab = world.grab;
  if (!grab || !grab.particle || grab.particle.broken) return;
  const p = grab.particle;
  const dx = grab.x - p.x;
  const dy = grab.y - p.y;
  const pull = 260;
  p.ax += dx * pull;
  p.ay += dy * pull;
  // Holding a part still: damp its motion so it does not flail.
  p.px = p.x - (p.x - p.px) * 0.6;
  p.py = p.y - (p.y - p.py) * 0.6;
}

let shotLabel = null;
if (shotName) {
  // Screenshot mode: stage the scene, draw it once, freeze. No loop, no sound.
  sound.enabled = false;
  shotLabel = stageShot(shotName, game);
  renderGame(ctx, game, actions);
  drawShotLabel(ctx, shotLabel);
} else {
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      applyGrab(game.world, STEP);
      updateWorld(game.world, STEP);
      accumulator -= STEP;
    }
    renderGame(ctx, game, actions);
    if (game.flash && Date.now() - (game.flashAt || 0) > 2600) game.flash = null;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/** The big caption over a staged screenshot. */
function drawShotLabel(ctx, shot) {
  if (!shot) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(20, 28, 40, 0.85)';
  const w = 760;
  // Low in the empty sky (y=210), clear of the top HUD and the challenge
  // panel — at y=128 it sat on top of both.
  ctx.beginPath();
  ctx.roundRect((VIEW.width - w) / 2, 210, w, 74, 12);
  ctx.fill();
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(shot.label, VIEW.width / 2, 240);
  ctx.fillStyle = '#ffffff';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(shot.sub, VIEW.width / 2, 268);
  ctx.restore();
}

// Live-testing hook: the play-test driver reads and drives the game through this.
window.__crashyard = {
  game,
  selectPart(kind) { game.selected = kind; },
  parts() { return game.world.parts.length; },
  particles() { return game.world.particles.length; },
  stars() { return (game.world.stars.bridge ? 1 : 0) + (game.world.stars.tower ? 1 : 0) + (game.world.stars.stars ? 1 : 0); },
  running() { return game.world.running; },
};
