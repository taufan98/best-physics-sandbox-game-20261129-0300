// Part factories: every buildable piece of the sandbox is born here.
// A part is a group of particles + constraints (+ springs), with one draw
// descriptor the renderer uses. Drag-built parts (beam, rope, spring) take
// two endpoints; click parts take one point.
import { makeParticle, makeConstraint, makeSpring, newGroupId } from './physics.js';

function registerPart(world, kind, group, particles, constraints, springs, draw) {
  const part = { kind, group, particles, constraints: constraints ?? [], springs: springs ?? [], draw };
  world.parts.push(part);
  for (const p of particles) world.particles.push(p);
  for (const c of part.constraints) world.constraints.push(c);
  for (const s of part.springs) world.springs.push(s);
  // Auto-join: a new joint landing on an existing joint welds to it, so
  // beams chained end to end, crates stacked, and ropes tied to structures
  // actually hold together instead of merely touching. A weld pins the two
  // joints at their meeting distance and never snaps — the beam itself is
  // what breaks under load.
  for (const p of particles) {
    for (const q of world.particles) {
      if (q === p || q.group === group || q.broken) continue;
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < 12) {
        // Joints that land nearly on top of each other (under 4 px) weld
        // flush (rest 0): a weld that keeps a 2–3 px gap instead fights the
        // settle every step — its strain sits near 1.9 forever and the
        // tension creeps into the parts it joins until their edges snap on
        // their own (the demo tower used to break an edge at ~4 s idle).
        // Joints further apart keep their meeting distance.
        const joint = makeConstraint(p, q, d < 4 ? 0 : d, 1, 0, 'joint');
        part.constraints.push(joint);
        world.constraints.push(joint);
      }
    }
  }
  return part;
}

function endpoints(x1, y1, x2, y2, minLen, maxLen) {
  let dx = x2 - x1;
  let dy = y2 - y1;
  let len = Math.sqrt(dx * dx + dy * dy);
  if (len < minLen) {
    const a = Math.atan2(dy, dx);
    len = minLen;
    x2 = x1 + Math.cos(a) * len;
    y2 = y1 + Math.sin(a) * len;
  }
  if (len > maxLen) {
    const a = Math.atan2(dy, dx);
    len = maxLen;
    x2 = x1 + Math.cos(a) * len;
    y2 = y1 + Math.sin(a) * len;
  }
  return { x1, y1, x2, y2, len, angle: Math.atan2(dy, dx) };
}

/** Wood beam: light, cheap, snaps under heavy strain. */
export function spawnBeamWood(world, x1, y1, x2, y2) {
  const e = endpoints(x1, y1, x2, y2, 40, 320);
  const group = newGroupId();
  const a = makeParticle(e.x1, e.y1, 1.2, 7, { group, kind: 'beam' });
  const b = makeParticle(e.x2, e.y2, 1.2, 7, { group, kind: 'beam' });
  const c = makeConstraint(a, b, e.len, 1, 0.22, 'wood');
  return registerPart(world, 'beamWood', group, [a, b], [c], [], { material: 'wood', width: 14 });
}

/** Steel beam: heavy, strong, barely breaks. */
export function spawnBeamSteel(world, x1, y1, x2, y2) {
  const e = endpoints(x1, y1, x2, y2, 40, 320);
  const group = newGroupId();
  const a = makeParticle(e.x1, e.y1, 2.4, 7, { group, kind: 'beam' });
  const b = makeParticle(e.x2, e.y2, 2.4, 7, { group, kind: 'beam' });
  const c = makeConstraint(a, b, e.len, 1, 0.55, 'steel');
  return registerPart(world, 'beamSteel', group, [a, b], [c], [], { material: 'steel', width: 12 });
}

/** Crate: a rigid-ish square of four joints with edge and diagonal braces. */
export function spawnCrate(world, x, y, size, options = {}) {
  const group = newGroupId();
  const h = (size ?? 56) / 2;
  const mass = options.mass ?? 2.2;
  const pts = [
    makeParticle(x - h, y - h, mass, 6, { group, kind: 'crate' }),
    makeParticle(x + h, y - h, mass, 6, { group, kind: 'crate' }),
    makeParticle(x + h, y + h, mass, 6, { group, kind: 'crate' }),
    makeParticle(x - h, y + h, mass, 6, { group, kind: 'crate' }),
  ];
  const edge = size ?? 56;
  const diag = edge * Math.SQRT2;
  const cons = [
    makeConstraint(pts[0], pts[1], edge, 1, 0.35, 'crateEdge'),
    makeConstraint(pts[1], pts[2], edge, 1, 0.35, 'crateEdge'),
    makeConstraint(pts[2], pts[3], edge, 1, 0.35, 'crateEdge'),
    makeConstraint(pts[3], pts[0], edge, 1, 0.35, 'crateEdge'),
    makeConstraint(pts[0], pts[2], diag, 0.9, 0.4, 'crateDiag'),
    makeConstraint(pts[1], pts[3], diag, 0.9, 0.4, 'crateDiag'),
  ];
  return registerPart(world, options.star ? 'star' : 'crate', group, pts, cons, [],
    { material: options.star ? 'star' : 'crate', size: edge, star: !!options.star });
}

/** Iron ball: one heavy particle, the wrecking ball. */
export function spawnBallIron(world, x, y) {
  const group = newGroupId();
  const p = makeParticle(x, y, 5, 21, { group, kind: 'ball', restitution: 0.2, friction: 0.15 });
  return registerPart(world, 'ballIron', group, [p], [], [], { material: 'iron', radius: 21 });
}

/** Bouncy ball: light, very springy. */
export function spawnBallBouncy(world, x, y) {
  const group = newGroupId();
  const p = makeParticle(x, y, 0.8, 16, { group, kind: 'ball', restitution: 0.85, friction: 0.2 });
  return registerPart(world, 'ballBouncy', group, [p], [], [], { material: 'spring', radius: 16 });
}

/** Wheel: rolls, spins, and drives a vehicle when the motor is on. */
export function spawnWheel(world, x, y, motor) {
  const group = newGroupId();
  const p = makeParticle(x, y, 2, 25, { group, kind: 'wheel', restitution: 0.25, friction: 0.35 });
  p.motor = !!motor;
  return registerPart(world, 'wheel', group, [p], [], [], { material: 'rubber', radius: 25 });
}

/** Rope: a sagging chain of joints between two points. */
export function spawnRope(world, x1, y1, x2, y2) {
  const e = endpoints(x1, y1, x2, y2, 50, 420);
  const group = newGroupId();
  const links = 6;
  const pts = [];
  for (let i = 0; i <= links; i++) {
    const t = i / links;
    pts.push(makeParticle(e.x1 + (e.x2 - e.x1) * t, e.y1 + (e.y2 - e.y1) * t, 0.5, 4, { group, kind: 'rope' }));
  }
  const cons = [];
  for (let i = 0; i < links; i++) {
    cons.push(makeConstraint(pts[i], pts[i + 1], e.len / links, 1, 0.3, 'rope'));
  }
  return registerPart(world, 'rope', group, pts, cons, [], { material: 'rope', width: 5 });
}

/** Spring: two joints joined by a soft, stretchy coil. */
export function spawnSpring(world, x1, y1, x2, y2) {
  const e = endpoints(x1, y1, x2, y2, 50, 300);
  const group = newGroupId();
  const a = makeParticle(e.x1, e.y1, 1, 6, { group, kind: 'spring' });
  const b = makeParticle(e.x2, e.y2, 1, 6, { group, kind: 'spring' });
  const spring = makeSpring(a, b, e.len, 9000);
  return registerPart(world, 'spring', group, [a, b], [], [spring], { material: 'spring', width: 10 });
}

/** Bomb: a heavy round charge with a short fuse. */
export function spawnBomb(world, x, y) {
  const group = newGroupId();
  const p = makeParticle(x, y, 1.6, 15, { group, kind: 'bomb', restitution: 0.3 });
  const part = registerPart(world, 'bomb', group, [p], [], [], { material: 'bomb', radius: 15 });
  world.bombs.push({ particle: p, fuse: 2.6, done: false, part });
  return part;
}

/** A ready-made vehicle: crate chassis + two motor wheels on beam axles.
 *  The wheels sit just under the chassis floor, axles at their true length. */
export function spawnVehicle(world, x, y) {
  const group = newGroupId();
  const chassis = spawnCrate(world, x, y - 18, 64, { mass: 2.6 });
  const wheelL = spawnWheel(world, x - 26, y + 40, true);
  const wheelR = spawnWheel(world, x + 26, y + 40, true);
  const axleRest = (a, b) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
  const axles = [
    makeConstraint(chassis.particles[3], wheelL.particles[0], axleRest(chassis.particles[3], wheelL.particles[0]), 1, 0.5, 'steel'),
    makeConstraint(chassis.particles[2], wheelR.particles[0], axleRest(chassis.particles[2], wheelR.particles[0]), 1, 0.5, 'steel'),
  ];
  for (const c of axles) world.constraints.push(c);
  // (No cross-braces: triangulating with rigid links over-constrains the
  // wheel as the chassis flexes and snaps links on its own within seconds
  // of idling; as springs they explode the vehicle outright — k=9000 is far
  // too stiff for this integrator. The motor push itself is fixed in
  // physics.js instead: it now pushes the whole vehicle, so nothing tips.)
  const vehicle = { kind: 'vehicle', group, parts: [chassis, wheelL, wheelR], axles };
  world.vehicles.push(vehicle);
  return vehicle;
}

/** Remove a whole part (all its particles, constraints and springs). */
export function removePart(world, part) {
  for (const p of part.particles) p.broken = true;
  for (const c of part.constraints) c.broken = true;
  for (const s of part.springs) s.broken = true;
  // Joints welded to this part's particles die with it.
  for (const c of world.constraints) {
    if (part.particles.includes(c.a) || part.particles.includes(c.b)) c.broken = true;
  }
  world.particles = world.particles.filter((p) => !p.broken);
  world.constraints = world.constraints.filter((c) => !c.broken);
  world.springs = world.springs.filter((s) => !s.broken);
  world.parts = world.parts.filter((q) => q !== part);
  world.bombs = world.bombs.filter((b) => b.part !== part);
}

/** The nearest part to a point, within maxDist of any of its particles. */
export function partAt(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist ?? 34;
  for (const part of world.parts) {
    for (const p of part.particles) {
      const d = Math.sqrt((p.x - x) * (p.x - x) + (p.y - y) * (p.y - y));
      if (d < bestD) { bestD = d; best = part; }
    }
  }
  return best;
}
