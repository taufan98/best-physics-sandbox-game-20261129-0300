// Input: mouse + keyboard for the sandbox. Placement is precise on purpose:
// positions snap to a 10 px grid (hold Shift for free placement) and drag-built
// parts snap to 15 degrees (hold Alt for a free angle). Clicking the toolbar,
// challenge tabs and buttons is hit-tested against the regions the renderer
// registered last frame.
import { PARTS, TOOLS, MAX_PARTS } from './config.js';
import { spawnBeamWood, spawnBeamSteel, spawnCrate, spawnBallIron, spawnBallBouncy, spawnWheel, spawnRope, spawnSpring, spawnBomb, removePart, partAt } from './parts.js';
import { startBridgeTest, detonateAll, resetWorld } from './world.js';
import { clamp } from './random.js';

const DRAG_PARTS = new Set(['beamWood', 'beamSteel', 'rope', 'spring']);
const ANGLE_STEP = Math.PI / 12;

function snapPosition(x, y, free) {
  if (free) return { x, y };
  return { x: Math.round(x / 10) * 10, y: Math.round(y / 10) * 10 };
}

function snapAngle(x1, y1, x2, y2, free) {
  if (free) return { x: x2, y: y2 };
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 1) return { x: x2, y: y2 };
  const snapped = Math.round(Math.atan2(dy, dx) / ANGLE_STEP) * ANGLE_STEP;
  return { x: x1 + Math.cos(snapped) * len, y: y1 + Math.sin(snapped) * len };
}

/** Wire mouse + keyboard to the canvas. `game` carries world, ui and sound. */
export function attachInput(canvas, game) {
  const world = game.world;
  let dragging = false;
  let dragStart = null;
  let dragCurrent = null;
  let grabParticle = null;

  function toWorld(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function regionAt(x, y) {
    for (const region of game.uiRegions) {
      if (x >= region.x && x <= region.x + region.w && y >= region.y && y <= region.y + region.h) return region;
    }
    return null;
  }

  function selectKind(kind) {
    game.selected = kind;
    game.sound.click();
  }

  function placePart(kind, x1, y1, x2, y2) {
    if (world.parts.length >= MAX_PARTS) {
      game.flash = 'Part limit reached — erase something first!';
      game.flashAt = Date.now();
      return;
    }
    let part = null;
    if (kind === 'beamWood') part = spawnBeamWood(world, x1, y1, x2, y2);
    else if (kind === 'beamSteel') part = spawnBeamSteel(world, x1, y1, x2, y2);
    else if (kind === 'crate') part = spawnCrate(world, x1, y1, 56);
    else if (kind === 'ballIron') part = spawnBallIron(world, x1, y1);
    else if (kind === 'ballBouncy') part = spawnBallBouncy(world, x1, y1);
    else if (kind === 'wheel') part = spawnWheel(world, x1, y1, false);
    else if (kind === 'rope') part = spawnRope(world, x1, y1, x2, y2);
    else if (kind === 'spring') part = spawnSpring(world, x1, y1, x2, y2);
    else if (kind === 'bomb') part = spawnBomb(world, x1, y1);
    else if (kind === 'star') part = spawnCrate(world, x1, y1, 52, { star: true, mass: 1.6 });
    if (part) {
      world.placed += 1;
      game.sound.pop();
    }
  }

  canvas.addEventListener('mousedown', (event) => {
    game.sound.ensure();
    const pos = toWorld(event);
    const region = regionAt(pos.x, pos.y);
    if (region) {
      region.action();
      return;
    }
    const snapped = snapPosition(pos.x, pos.y, event.shiftKey);
    if (game.selected === 'grab') {
      let best = null;
      let bestD = 48;
      for (const p of world.particles) {
        const d = Math.sqrt((p.x - pos.x) * (p.x - pos.x) + (p.y - pos.y) * (p.y - pos.y));
        if (d < bestD) { bestD = d; best = p; }
      }
      grabParticle = best;
      world.grab = best ? { particle: best, x: pos.x, y: pos.y } : null;
      return;
    }
    if (game.selected === 'erase') {
      const part = partAt(world, pos.x, pos.y, 40);
      if (part) {
        removePart(world, part);
        game.sound.thud(0.4);
      }
      return;
    }
    if (game.selected === 'pin') {
      let best = null;
      let bestD = 40;
      for (const p of world.particles) {
        const d = Math.sqrt((p.x - pos.x) * (p.x - pos.x) + (p.y - pos.y) * (p.y - pos.y));
        if (d < bestD) { bestD = d; best = p; }
      }
      if (best) {
        best.pinned = !best.pinned;
        game.sound.click();
      }
      return;
    }
    dragging = true;
    dragStart = snapped;
    dragCurrent = snapped;
    game.ghost = { kind: game.selected, x1: snapped.x, y1: snapped.y, x2: snapped.x, y2: snapped.y };
  });

  canvas.addEventListener('mousemove', (event) => {
    const pos = toWorld(event);
    game.hover = pos;
    if (grabParticle && world.grab) {
      world.grab.x = pos.x;
      world.grab.y = pos.y;
      return;
    }
    if (!dragging || !dragStart) return;
    const snapped = snapPosition(pos.x, pos.y, event.shiftKey);
    const angled = DRAG_PARTS.has(game.selected)
      ? snapAngle(dragStart.x, dragStart.y, snapped.x, snapped.y, event.altKey)
      : snapped;
    dragCurrent = angled;
    game.ghost = { kind: game.selected, x1: dragStart.x, y1: dragStart.y, x2: angled.x, y2: angled.y };
  });

  canvas.addEventListener('mouseup', (event) => {
    const pos = toWorld(event);
    if (grabParticle) {
      grabParticle = null;
      world.grab = null;
      return;
    }
    if (!dragging || !dragStart) return;
    dragging = false;
    const snapped = snapPosition(pos.x, pos.y, event.shiftKey);
    const end = DRAG_PARTS.has(game.selected)
      ? snapAngle(dragStart.x, dragStart.y, snapped.x, snapped.y, event.altKey)
      : snapped;
    game.ghost = null;
    // Never place parts inside the toolbar strip.
    if (end.y > 628) return;
    placePart(game.selected, dragStart.x, dragStart.y, end.x, end.y);
    dragStart = null;
    dragCurrent = null;
  });

  canvas.addEventListener('mouseleave', () => {
    dragging = false;
    dragStart = null;
    game.ghost = null;
    grabParticle = null;
    world.grab = null;
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    for (const part of PARTS) {
      if (part.key === key) { selectKind(part.kind); return; }
    }
    for (const tool of TOOLS) {
      if (tool.key === key) { selectKind(tool.kind); return; }
    }
    if (key === ' ') {
      event.preventDefault();
      world.running = !world.running;
      game.sound.click();
    } else if (key === 'r') {
      resetWorld(world);
      game.sound.click();
    } else if (key === 'm') {
      world.motorOn = !world.motorOn;
      game.sound.click();
    } else if (key === 'd') {
      detonateAll(world);
    } else if (key === 'c') {
      for (const part of [...world.parts]) removePart(world, part);
      game.sound.click();
    } else if (key === 't') {
      startBridgeTest(world);
    } else if (key === '[' || key === ']') {
      const order = ['bridge', 'tower', 'stars'];
      const i = order.indexOf(world.challenge);
      world.challenge = order[(i + (key === ']' ? 1 : 2)) % 3];
      game.sound.click();
    }
  });

  return { selectKind };
}

/** The toolbar buttons' actions, shared by mouse clicks and the renderer. */
export function toolbarActions(game) {
  const world = game.world;
  return {
    selectPart: (kind) => { game.selected = kind; game.sound.click(); },
    toggleRun: () => { world.running = !world.running; game.sound.click(); },
    toggleMotor: () => { world.motorOn = !world.motorOn; game.sound.click(); },
    testBridge: () => startBridgeTest(world),
    detonate: () => detonateAll(world),
    reset: () => { resetWorld(world); game.sound.click(); },
    clear: () => { for (const part of [...world.parts]) removePart(world, part); game.sound.click(); },
    toggleSound: () => { game.sound.muted = !game.sound.muted; game.sound.click(); },
    setChallenge: (id) => { world.challenge = id; game.sound.click(); },
    setGravity: (value) => { world.gravity = clamp(value, 300, 3000); },
    setWind: (value) => { world.wind = clamp(value, -600, 600); },
  };
}
