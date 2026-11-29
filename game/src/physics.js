// Crashyard physics: a small Verlet engine. Particles carry position and
// previous position (so velocity is implicit); distance constraints hold
// shapes together and snap when strained past their limit; static segments
// are the ground, cliffs, ramps and scaffold. No library, written for this game.
import { clamp } from './random.js';
import { MOTOR_ACCEL } from './config.js';
import { removePart } from './parts.js';
// (Cycle is safe: parts.js only calls physics functions at run time, and
// physics.js only calls removePart at run time, inside detonateBomb.)

let nextParticleId = 1;
let nextGroupId = 1;

/** A point mass. r is its collision radius (0 for a bare joint). */
export function makeParticle(x, y, mass, radius, options = {}) {
  return {
    id: nextParticleId++,
    x, y, px: x, py: y,
    ax: 0, ay: 0,
    invM: mass > 0 ? 1 / mass : 0,
    mass,
    r: radius,
    pinned: !!options.pinned,
    restitution: options.restitution ?? 0.15,
    friction: options.friction ?? 0.35,
    group: options.group ?? 0,
    kind: options.kind ?? 'joint',
    spin: 0,
    broken: false,
  };
}

/** A distance constraint between two particles. breakAt is the strain
 *  (|len-rest|/rest) that snaps it, or 0 for unbreakable. */
export function makeConstraint(a, b, rest, stiffness, breakAt, kind) {
  return { a, b, rest, stiff: stiffness, breakAt: breakAt ?? 0, kind: kind ?? 'link', broken: false };
}

/** A soft spring constraint: pulls toward its rest length with a spring force. */
export function makeSpring(a, b, rest, strength) {
  return { a, b, rest, k: strength, kind: 'spring' };
}

/** A static line segment the particles collide with. */
export function makeSegment(x1, y1, x2, y2, options = {}) {
  return { x1, y1, x2, y2, friction: options.friction ?? 0.4, bounce: options.bounce ?? 0.1, kind: options.kind ?? 'ground' };
}

/** Reset the id counters (used when a world is rebuilt for a screenshot). */
export function resetIds() {
  nextParticleId = 1;
  nextGroupId = 1;
}

export function newGroupId() {
  return nextGroupId++;
}

/**
 * One fixed physics step. `events` collects what happened this step
 * ({type:'break'|'impact'|'land', ...}) so sound and effects can react.
 */
export function stepPhysics(world, dt, events) {
  const gravity = world.gravity;
  const wind = world.wind;
  const damping = 0.999;
  const particles = world.particles;

  // Motor: vehicles drive. Push every particle of each registered vehicle
  // (chassis AND wheels), not just the wheels: pushing only the wheels acts
  // at the bottom while the chassis mass sits above it, so the push tips the
  // chassis over backwards — the wheels drive out from under it and it folds
  // onto its side. Pushing the whole vehicle is pure translation; the wheels
  // still roll (their spin follows their velocity). Unregistered motor wheels
  // (a player-built rig) get the push on the wheel alone.
  if (world.motorOn) {
    const pushed = new Set();
    for (const v of world.vehicles ?? []) {
      for (const part of v.parts) {
        for (const p of part.particles) {
          if (!p.pinned && !pushed.has(p)) {
            p.ax += world.motorDir * MOTOR_ACCEL;
            pushed.add(p);
          }
        }
      }
    }
    for (const p of particles) {
      if (p.kind === 'wheel' && p.motor && !pushed.has(p)) {
        p.ax += world.motorDir * MOTOR_ACCEL;
      }
    }
  }

  // Verlet integration.
  for (const p of particles) {
    if (p.pinned || p.broken) continue;
    const vx = (p.x - p.px) * damping;
    const vy = (p.y - p.py) * damping;
    p.px = p.x;
    p.py = p.y;
    p.x += vx + (p.ax + wind) * dt * dt;
    p.y += vy + (p.ay + gravity) * dt * dt;
    p.spin += vx * 0.02;
    p.ax = 0;
    p.ay = 0;
  }

  // Springs: Hooke force as acceleration.
  for (const s of world.springs) {
    const a = s.a;
    const b = s.b;
    if (a.broken || b.broken) continue;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 0.0001;
    const stretch = len - s.rest;
    const force = (stretch * s.k) / len;
    const fx = dx * force;
    const fy = dy * force;
    if (!a.pinned) { a.ax += fx * a.invM; a.ay += fy * a.invM; }
    if (!b.pinned) { b.ax -= fx * b.invM; b.ay -= fy * b.invM; }
  }

  // Constraints, solved several times for stiffness. A constraint whose
  // strain passes breakAt snaps and reports a break event. Sixteen passes
  // keep a triangulated truss level under its own weight; eight let it sag.
  for (let iter = 0; iter < 16; iter++) {
    for (const c of world.constraints) {
      if (c.broken) continue;
      const a = c.a;
      const b = c.b;
      if (a.broken || b.broken) { c.broken = true; continue; }
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.sqrt(dx * dx + dy * dy) || 0.0001;
      // A zero-rest weld pins two joints together: it never snaps, and its
      // strain is meaningless, so the break check skips it.
      const strain = c.rest < 1 ? 0 : (len - c.rest) / c.rest;
      if (c.breakAt > 0 && Math.abs(strain) > c.breakAt) {
        c.broken = true;
        if (events) events.push({ type: 'break', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, kind: c.kind, strain });
        continue;
      }
      const diff = ((len - c.rest) / len) * c.stiff;
      const wSum = a.invM + b.invM;
      if (wSum === 0) continue;
      const wa = a.invM / wSum;
      const wb = b.invM / wSum;
      if (!a.pinned) { a.x += dx * diff * wa; a.y += dy * diff * wa; }
      if (!b.pinned) { b.x -= dx * diff * wb; b.y -= dy * diff * wb; }
    }
  }

  // Particle vs static segment collision.
  for (const p of particles) {
    if (p.broken || p.r <= 0) continue;
    for (const s of world.segments) {
      collideParticleSegment(p, s, dt, events);
    }
  }

  // Beams, ropes and crate edges are solid too: a ball rolls along a beam
  // instead of falling between its joints. The push is shared with the
  // beam's endpoints, so weight sags the beam.
  const BEAM_PAD = { wood: 7, steel: 6, crateEdge: 0, rope: 2 };
  for (const c of world.constraints) {
    if (c.broken || BEAM_PAD[c.kind] === undefined) continue;
    for (const p of particles) {
      if (p.broken || p.r <= 0 || p === c.a || p === c.b) continue;
      collideParticleLine(p, c.a.x, c.a.y, c.b.x, c.b.y, p.r + BEAM_PAD[c.kind], 0.4, 0.1, dt, events, c);
    }
  }

  // Particle vs particle collision (circles only). Two particles joined by a
  // constraint never push each other apart (a wheel and its axle, for one).
  const joined = new Set();
  for (const c of world.constraints) {
    if (c.broken) continue;
    joined.add(`${Math.min(c.a.id, c.b.id)}-${Math.max(c.a.id, c.b.id)}`);
  }
  for (let i = 0; i < particles.length; i++) {
    const a = particles[i];
    if (a.broken || a.r <= 0) continue;
    for (let j = i + 1; j < particles.length; j++) {
      const b = particles[j];
      if (b.broken || b.r <= 0) continue;
      if (joined.has(`${Math.min(a.id, b.id)}-${Math.max(a.id, b.id)}`)) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const overlap = (min - d) / d;
      const wSum = a.invM + b.invM;
      if (wSum === 0) continue;
      const wa = a.invM / wSum;
      const wb = b.invM / wSum;
      if (!a.pinned) { a.x -= dx * overlap * wa; a.y -= dy * overlap * wa; }
      if (!b.pinned) { b.x += dx * overlap * wb; b.y += dy * overlap * wb; }
      const speed = Math.abs((a.x - a.px) - (b.x - b.px)) + Math.abs((a.y - a.py) - (b.y - b.py));
      if (speed > 260 && events) {
        events.push({ type: 'impact', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, speed });
      }
    }
  }

  // Bombs: fuse counts down, then the blast goes off.
  for (const bomb of world.bombs) {
    if (bomb.done) continue;
    bomb.fuse -= dt;
    if (bomb.fuse <= 0) {
      detonateBomb(world, bomb, events);
    }
  }
}

/** Push a particle out of a line, with friction and bounce. When `ends` is
 *  given (a beam or crate edge), the push is shared with the line's two
 *  endpoints by inverse mass, so a heavy ball really sags a light beam. */
function collideParticleLine(p, x1, y1, x2, y2, radius, friction, bounce, dt, events, ends) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((p.x - x1) * dx + (p.y - y1) * dy) / len2;
  t = clamp(t, 0, 1);
  const cx = x1 + dx * t;
  const cy = y1 + dy * t;
  let nx = p.x - cx;
  let ny = p.y - cy;
  let dist = Math.sqrt(nx * nx + ny * ny);
  // A joint particle sits on (or welded within a hair of) the end of the
  // beams it joins: its distance to the line is zero, which would read as a
  // deep penetration and launch it (and shove the beam's ends down) every
  // step. Joints are not bodies resting on the line — skip them.
  if (Math.hypot(p.x - x1, p.y - y1) < 2.5 || Math.hypot(p.x - x2, p.y - y2) < 2.5) return;
  if (dist < radius) {
    // The contact normal. For a contact in the middle of the line it is the
    // line's own normal, pointing at the side the particle is on NOW. The old
    // code aimed it at the particle's previous position instead, which tilts
    // the normal backwards for anything moving fast: every landing reflected
    // the velocity back the way it came, bleeding ~400 px/s of forward speed
    // and popping the ball up — that is why the bridge-test ball ground to a
    // halt on the deck and the ramp landing ate its speed. Only when the
    // particle sits essentially ON the line (|signed| <= 1 px — the
    // resting-jiggle case that used to tunnel crates through the floor) do
    // we fall back to the side it came from. A contact at the line's end is
    // a round cap: push radially away from the endpoint.
    const len = Math.sqrt(len2) || 1;
    const signed = sideOfLine(p.x, p.y, x1, y1, x2, y2);
    const interior = t > 0.001 && t < 0.999;
    // Direction from the line back to where the particle was last step,
    // used only for the near-the-line fallback below.
    const ox = p.px - cx;
    const oy = p.py - cy;
    const od = Math.sqrt(ox * ox + oy * oy);
    if (interior && Math.abs(signed) > 1) {
      const s = signed > 0 ? 1 : -1;
      nx = (dy / len) * s;
      ny = (-dx / len) * s;
    } else if (!interior && dist > 0.5) {
      nx /= dist;
      ny /= dist;
    } else if (od > 0.5) {
      nx = ox / od;
      ny = oy / od;
    } else if (dist > 0.5) {
      nx /= dist;
      ny /= dist;
    } else {
      nx = 0;
      ny = -1;
    }
    const depth = radius - ((p.x - cx) * nx + (p.y - cy) * ny);
    resolveLinePush(p, nx, ny, depth, friction, bounce, dt, events, ends);
    return;
  }
  // Swept check: a fast particle can cross a thin line in one step and end
  // up past it (tunnelling). If it changed sides since last step, push it
  // back to the side it came from.
  const sPrev = sideOfLine(p.px, p.py, x1, y1, x2, y2);
  const sNow = sideOfLine(p.x, p.y, x1, y1, x2, y2);
  if (sPrev * sNow < 0 && Math.abs(sNow) < radius + 60) {
    const f = sPrev / (sPrev - sNow);
    const crossX = p.px + (p.x - p.px) * f;
    const crossY = p.py + (p.y - p.py) * f;
    const tc = len2 === 0 ? 0 : ((crossX - x1) * dx + (crossY - y1) * dy) / len2;
    if (tc > -0.05 && tc < 1.05) {
      const len = Math.sqrt(len2) || 1;
      let sx = dy / len;
      let sy = -dx / len;
      if (sPrev < 0) { sx = -sx; sy = -sy; }
      const depth = Math.min(60, radius - sNow * (sPrev > 0 ? 1 : -1));
      resolveLinePush(p, sx, sy, depth, friction, bounce, dt, events, ends);
    }
  }
}

/** Signed distance from a point to a line (positive on one side). */
function sideOfLine(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  return ((px - x1) * dy - (py - y1) * dx) / len;
}

/** Push the particle out along a normal by `depth`, sharing the push with
 *  the line's endpoints when given, then reflect/damp its velocity. */
function resolveLinePush(p, nx, ny, depth, friction, bounce, dt, events, ends) {
  if (p.pinned) return;
  // Velocity BEFORE the positional push: the push is a position correction,
  // not motion, and reading velocity after it folds the push into the
  // velocity — a fast landing then reads ~0 normal speed and never bounces
  // (a bouncy ball would land dead), and a heavy ball's small shared push
  // reads as a backward tilt. Read it first, push second.
  const vx = p.x - p.px;
  const vy = p.y - p.py;
  // Positional separation: the particle gets the whole push, so a heavy ball
  // can no longer sink into a light beam — it used to keep only its
  // inverse-mass share (~19% for an iron ball on steel) and settle ~15 px
  // deep in the deck. The beam's ends still take their inverse-mass share
  // of the same push, so weight still sags the beam.
  if (ends) {
    const wA = ends.a.pinned ? 0 : ends.a.invM;
    const wB = ends.b.pinned ? 0 : ends.b.invM;
    const total = wA + wB || 1;
    p.x += nx * depth;
    p.y += ny * depth;
    if (wA > 0) { ends.a.x -= nx * depth * (wA / total); ends.a.y -= ny * depth * (wA / total); }
    if (wB > 0) { ends.b.x -= nx * depth * (wB / total); ends.b.y -= ny * depth * (wB / total); }
  } else {
    p.x += nx * depth;
    p.y += ny * depth;
  }
  const vn = vx * nx + vy * ny;
  if (vn < 0) {
    const tx = -ny;
    const ty = nx;
    const vt = vx * tx + vy * ty;
    // Rolling friction as a steady deceleration (Coulomb-style): a fixed
    // bite out of the tangential speed each contact step, never reversing
    // it — a percentage per step would bleed all speed in a second.
    const decel = p.friction * friction * 0.23;
    const newVn = -vn * bounce;
    const newVt = vt > 0 ? Math.max(0, vt - decel) : Math.min(0, vt + decel);
    p.px = p.x - (nx * newVn + tx * newVt);
    p.py = p.y - (ny * newVn + ty * newVt);
    const impactSpeed = -vn / dt;
    if (impactSpeed > 320 && events) {
      events.push({ type: 'impact', x: p.x, y: p.y, speed: impactSpeed });
    }
  }
}

/** Push a particle out of a static segment, with friction and bounce. */
function collideParticleSegment(p, s, dt, events) {
  collideParticleLine(p, s.x1, s.y1, s.x2, s.y2, p.r, s.friction, Math.max(p.restitution, s.bounce), dt, events, null);
}

/** A bomb goes off: radial impulse, nearby constraints snap, effects spawn. */
export function detonateBomb(world, bomb, events) {
  bomb.done = true;
  const p = bomb.particle;
  const RADIUS = 190;
  const POWER = 2600;
  for (const q of world.particles) {
    if (q.broken || q.pinned) continue;
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > RADIUS || d === 0) continue;
    const falloff = 1 - d / RADIUS;
    const kick = POWER * falloff;
    const nx = dx / d;
    const ny = dy / d;
    q.px -= nx * kick * (1 / 60);
    q.py -= ny * kick * (1 / 60);
  }
  for (const c of world.constraints) {
    if (c.broken) continue;
    const mx = (c.a.x + c.b.x) / 2;
    const my = (c.a.y + c.b.y) / 2;
    const d = Math.sqrt((mx - p.x) * (mx - p.x) + (my - p.y) * (my - p.y));
    if (d < RADIUS * 0.7) {
      c.broken = true;
      if (events) events.push({ type: 'break', x: mx, y: my, kind: c.kind, strain: 9 });
    }
  }
  if (events) events.push({ type: 'boom', x: p.x, y: p.y });
  world.shake = Math.min(26, world.shake + 18);
  // The spent bomb is gone: remove its part, or it keeps falling around
  // the yard drawn as a live bomb with a lit fuse (the stars shot used to
  // show a bomb sitting on the scaffold long after it had gone off).
  if (bomb.part) removePart(world, bomb.part);
}
