// World state: the static yard (ground, canyon, ramps, scaffold), the demo
// scene that greets the player, challenge tracking, and the per-frame update
// that steps physics and judges the challenges.
import { GROUND_Y, GAP_LEFT, GAP_RIGHT, PIT_Y, TOWER_LINE_Y, FLAG_X, STAR_PERCH, GRAVITY_DEFAULT, WIND_DEFAULT } from './config.js';
import { makeSegment, resetIds, stepPhysics } from './physics.js';
import { spawnBeamWood, spawnBeamSteel, spawnCrate, spawnBallIron, spawnWheel, spawnVehicle, spawnBomb } from './parts.js';
import { makeRng } from './random.js';

/** Build a fresh empty world: statics, no parts, challenges reset. */
export function createWorld() {
  resetIds();
  const world = {
    particles: [],
    constraints: [],
    springs: [],
    parts: [],
    bombs: [],
    vehicles: [],
    segments: buildYard(),
    gravity: GRAVITY_DEFAULT,
    wind: WIND_DEFAULT,
    motorOn: false,
    motorDir: 1,
    running: true,
    shake: 0,
    time: 0,
    effects: [],
    notices: [],
    challenge: 'bridge',
    stars: { bridge: false, tower: false, stars: false },
    towerHold: 0,
    ballTested: false,
    ballPassed: false,
    testBall: null,
    starStart: STAR_PERCH.map((s) => ({ x: s.x, y: s.y })),
    starParts: [],
    collapsed: 0,
    placed: 0,
  };
  return world;
}

/** The yard: left ground, right ground, canyon pit, launch ramp, scaffold. */
export function buildYard() {
  return [
    makeSegment(-40, GROUND_Y, GAP_LEFT, GROUND_Y, { kind: 'ground' }),
    makeSegment(GAP_RIGHT, GROUND_Y, 1320, GROUND_Y, { kind: 'ground' }),
    // Canyon walls and pit floor.
    makeSegment(GAP_LEFT, GROUND_Y, GAP_LEFT, PIT_Y, { kind: 'wall' }),
    makeSegment(GAP_RIGHT, GROUND_Y, GAP_RIGHT, PIT_Y, { kind: 'wall' }),
    makeSegment(GAP_LEFT, PIT_Y, GAP_RIGHT, PIT_Y, { kind: 'pit' }),
    // Launch ramp on the left cliff for the bridge test ball.
    makeSegment(60, 560, 330, GROUND_Y, { kind: 'ramp' }),
    // Scaffold posts and perch for the star crates.
    makeSegment(950, GROUND_Y, 950, 428, { kind: 'scaffold' }),
    makeSegment(1140, GROUND_Y, 1140, 428, { kind: 'scaffold' }),
    makeSegment(940, 428, 1150, 428, { kind: 'scaffold' }),
    // Side walls keep parts in the yard.
    makeSegment(0, -40, 0, GROUND_Y, { kind: 'wall' }),
    makeSegment(1280, -40, 1280, GROUND_Y, { kind: 'wall' }),
  ];
}

/** The demo scene: a bridge over the canyon, a crate tower, a vehicle on
 *  the ramp and three stars on the scaffold — the yard looks built, not dumped. */
export function buildDemoScene(world) {
  // Bridge: a proper truss over the gap. A flat chain of beams sags into a
  // hammock under its own weight, so the bridge is triangulated: a steel
  // deck, a wood lower chord, and verticals + diagonals between them. Each
  // triangle is rigid, so the deck stays level and holds the test ball.
  // (That is also the lesson for the player: brace with triangles.)
  // The deck line sits 6 px below ground level, so the deck's top surface
  // is flush with the ground and the ball rolls on without a step; the two
  // deck ends are pinned to the cliff edges.
  const gapY = GROUND_Y + 6;
  const deckX = [GAP_LEFT, 568, 616, 664, 712, GAP_RIGHT];
  const lowerY = gapY + 42;
  const deckBeams = [];
  for (let i = 0; i < deckX.length - 1; i++) {
    deckBeams.push(spawnBeamSteel(world, deckX[i], gapY, deckX[i + 1], gapY));
  }
  // The deck ends sit exactly on the pit walls: give their joints radius 0,
  // so the walls never shove them (a joint with radius collides with the
  // wall it is welded to and fights the weld every step). They are pure
  // joints — the truss holds them, and the ball rolls over the deck line.
  deckBeams[0].particles[0].r = 0;
  deckBeams[deckBeams.length - 1].particles[1].r = 0;
  // And PIN the deck ends to the cliff edges. Without the pin the whole
  // truss is unanchored: it sinks ~18 px until its lower chord lands on the
  // pit floor, dropping the deck out from under the test ball (the ball then
  // has to climb back up 18 px and stalls mid-bridge).
  deckBeams[0].particles[0].pinned = true;
  deckBeams[deckBeams.length - 1].particles[1].pinned = true;
  for (let i = 1; i < deckX.length - 1; i++) {
    spawnBeamWood(world, deckX[i], gapY, deckX[i], lowerY);
    spawnBeamWood(world, deckX[i], gapY, deckX[i + 1], lowerY);
  }
  // The two end panels need a diagonal each, or they hinge at the deck ends
  // and the whole bridge sags: deck end to the first lower joint, both sides.
  // These two carry the whole load path to the ground, so they are steel.
  // Their top joints sit on the pit walls too, so they are radius 0 as well.
  const endDiagL = spawnBeamSteel(world, deckX[0], gapY, deckX[1], lowerY);
  const endDiagR = spawnBeamSteel(world, deckX[deckX.length - 1], gapY, deckX[deckX.length - 2], lowerY);
  endDiagL.particles[0].r = 0;
  endDiagR.particles[0].r = 0;
  // Same anchor point as the deck ends (welded to them): pin them too.
  endDiagL.particles[0].pinned = true;
  endDiagR.particles[0].pinned = true;
  for (let i = 1; i < deckX.length - 2; i++) {
    spawnBeamWood(world, deckX[i], lowerY, deckX[i + 1], lowerY);
  }
  // Tower of crates on the right ground, tucked under the scaffold between
  // its posts — NOT in the bridge-test ball's lane. It used to stand at
  // 860–918, square in the ball's path to the flag (and the flag at 1000 sat
  // behind the scaffold post at 950), so the ball could never reach the flag
  // at all. The flag now sits at 900, just past the bridge, and the lane
  // 760–900 is clear ground.
  spawnCrate(world, 1017, GROUND_Y - 30, 56);
  spawnCrate(world, 1073, GROUND_Y - 30, 56);
  spawnCrate(world, 1045, GROUND_Y - 86, 56);
  spawnCrate(world, 1045, GROUND_Y - 142, 52);
  // A short plank laid exactly across the top crate's corners: its ends weld
  // to the corners, so it rides the tower instead of falling through it.
  spawnBeamWood(world, 1019, GROUND_Y - 168, 1071, GROUND_Y - 168);
  // Vehicle parked on the right ground, facing left — turn the motor on and
  // it drives back across the bridge toward the ramp.
  spawnVehicle(world, 1210, 577);
  world.motorDir = -1;
  // A heavy ball parked under the ramp's top, clear of the bridge-test lane.
  spawnBallIron(world, 60, GROUND_Y - 24);
  // Three star crates on the scaffold perch.
  for (const s of STAR_PERCH) {
    world.starParts.push(spawnCrate(world, s.x, s.y - 28, 52, { star: true, mass: 1.6 }));
  }
}

/** Reset the world to the demo scene. */
export function resetWorld(world) {
  const fresh = createWorld();
  Object.assign(world, fresh);
  buildDemoScene(world);
}

/** Start the bridge test: roll an iron ball down the ramp toward the bridge,
 *  with a running start so it can climb onto the bridge deck. */
export function startBridgeTest(world) {
  if (world.testBall) return;
  world.ballTested = true;
  world.ballPassed = false;
  // Spawn ON the ramp, a few px above its surface (ramp top at x=70 is
  // y~563, so the ball rests at 542). The old spawn 90 px above the ramp
  // with a 720 px/s shove flew clean over it and slammed into the flat
  // ground past the ramp's foot instead — the ramp never got used.
  world.testBall = spawnBallIron(world, 70, 538);
  const p = world.testBall.particles[0];
  p.px = p.x - 5;
  addNotice(world, 'Ball rolling — hold the bridge!');
}

/** Detonate every planted bomb right now. */
export function detonateAll(world) {
  for (const bomb of world.bombs) {
    if (!bomb.done) bomb.fuse = 0.001;
  }
  addNotice(world, 'BOOM — all bombs lit!');
}

/** A short floating notice shown over the yard. */
export function addNotice(world, text) {
  world.notices.push({ text, life: 2.4 });
  if (world.notices.length > 3) world.notices.shift();
}

/** Spawn a burst of debris particles at a point (visual only). */
export function spawnDebris(world, x, y, color, count, speed) {
  const rng = makeRng((world.time * 1000) | 0 ^ (x | 0));
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const v = (0.3 + rng() * 0.7) * speed;
    world.effects.push({
      kind: 'debris', x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3,
      life: 0.6 + rng() * 0.7, maxLife: 1.3, color, size: 2 + rng() * 4,
    });
  }
}

/** Spawn an expanding shockwave ring at a point (visual only). */
export function spawnRing(world, x, y, color) {
  world.effects.push({ kind: 'ring', x, y, life: 0.5, maxLife: 0.5, color });
}

/** Advance the world one frame: physics, effects, challenge judging. */
export function updateWorld(world, dt) {
  if (!world.running) return;
  const events = [];
  stepPhysics(world, dt, events);
  world.time += dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 40);

  for (const e of events) {
    if (e.type === 'break') {
      world.collapsed += 1;
      spawnDebris(world, e.x, e.y, '#b07a3f', 6, 160);
      world.sound?.thud(Math.min(1, 0.3 + Math.abs(e.strain) * 0.1));
    } else if (e.type === 'impact' && e.speed > 500) {
      spawnDebris(world, e.x, e.y, '#cfc4ae', 3, 90);
      world.sound?.thud(Math.min(1, e.speed / 1400));
    } else if (e.type === 'boom') {
      spawnDebris(world, e.x, e.y, '#ff9a3d', 26, 420);
      spawnDebris(world, e.x, e.y, '#3a3a3a', 14, 260);
      spawnRing(world, e.x, e.y, '#ffb347');
      world.sound?.boom();
    }
  }

  // Effects age out.
  for (const fx of world.effects) {
    fx.life -= dt;
    if (fx.kind === 'debris') {
      fx.vy += 900 * dt;
      fx.x += fx.vx * dt;
      fx.y += fx.vy * dt;
      if (fx.y > GROUND_Y - 2) { fx.y = GROUND_Y - 2; fx.vy *= -0.4; fx.vx *= 0.7; }
    }
  }
  world.effects = world.effects.filter((fx) => fx.life > 0);
  for (const n of world.notices) n.life -= dt;
  world.notices = world.notices.filter((n) => n.life > 0);

  judgeChallenges(world);
}

/** Check the three challenges against the live world. */
function judgeChallenges(world) {
  // Bridge: the test ball crossed the green flag on the right ground.
  if (world.testBall && !world.ballPassed) {
    const p = world.testBall.particles[0];
    if (p.x > FLAG_X && p.y > GROUND_Y - 60) {
      world.ballPassed = true;
      if (!world.stars.bridge) {
        world.stars.bridge = true;
        addNotice(world, '★ BRIDGE HELD! The ball made it across!');
        spawnRing(world, FLAG_X, GROUND_Y - 30, '#ffd94a');
        world.sound?.chime();
      }
    }
    if (p.y > PIT_Y - 10 && p.x > GAP_LEFT && p.x < GAP_RIGHT) {
      addNotice(world, 'The ball fell in the canyon — rebuild and try again!');
      world.testBall = null;
    }
  }

  // Tower: any player-built particle above the banner line, held 5 seconds.
  if (!world.stars.tower) {
    let top = Infinity;
    for (const part of world.parts) {
      if (part.kind === 'star') continue;
      for (const p of part.particles) {
        if (p.y < top) top = p.y;
      }
    }
    if (top < TOWER_LINE_Y) {
      world.towerHold += 1 / 60;
      if (world.towerHold >= 5) {
        world.stars.tower = true;
        addNotice(world, '★ TOWER HIGH! It held for 5 seconds!');
        world.sound?.chime();
      }
    } else {
      world.towerHold = 0;
    }
  }

  // Stars: all three star crates knocked off their perch.
  if (!world.stars.stars && world.starParts.length === 3) {
    const down = world.starParts.filter((part) => {
      const cx = part.particles.reduce((s, p) => s + p.x, 0) / part.particles.length;
      const cy = part.particles.reduce((s, p) => s + p.y, 0) / part.particles.length;
      const start = world.starStart[world.starParts.indexOf(part)];
      return cy > 560 || Math.abs(cx - start.x) > 120;
    }).length;
    if (down === 3) {
      world.stars.stars = true;
      addNotice(world, '★ ALL STARS DOWN! Challenge complete!');
      world.sound?.chime();
    }
  }
}

/** How many of the three challenge stars the player has earned. */
export function starsEarned(world) {
  return (world.stars.bridge ? 1 : 0) + (world.stars.tower ? 1 : 0) + (world.stars.stars ? 1 : 0);
}
