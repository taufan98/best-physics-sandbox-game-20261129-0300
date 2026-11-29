// Staged screenshot scenes. Each one builds a fresh world, then plays the
// real rules forward for a fixed number of steps, so the frame is what real
// play looks like and the same seed always gives the same frame. In shot mode
// the game draws once and freezes (no animation loop).
import { STEP } from './config.js';
import { createWorld, buildDemoScene, updateWorld, startBridgeTest, detonateAll } from './world.js';
import { spawnBeamWood, spawnBeamSteel, spawnCrate, spawnBallIron, spawnBomb, spawnVehicle } from './parts.js';

/** Run the world forward `seconds` of simulation, in fixed steps. */
function runFor(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) updateWorld(world, STEP);
}

/**
 * Stage a named scene into `game` (replacing its world) and return the
 * overlay label to draw over the frozen frame. Scenes: cover | build |
 * collapse | stars.
 */
export function stageShot(name, game) {
  const world = createWorld();
  game.world = world;
  world.sound = game.sound;

  if (name === 'build') {
    // A bridge half-built: two beams and a steel brace placed, a crate and a
    // ball waiting, a ghost beam mid-drag, the tower standing on the right.
    // The beams sit at y=600, above the toolbar (which covers y=628 up):
    // at deck height they would be hidden behind it. The run is short
    // (0.12 s) so the placed beams have barely started to fall — the frame
    // is the moment of placement, ghost beam and all.
    spawnBeamWood(world, 510, 600, 590, 600);
    spawnBeamWood(world, 590, 600, 670, 600);
    spawnBeamSteel(world, 510, 600, 590, 556);
    spawnCrate(world, 700, 612, 56);
    spawnBallIron(world, 420, 619);
    spawnCrate(world, 860, 610, 56);
    spawnCrate(world, 918, 610, 56);
    spawnCrate(world, 889, 554, 56);
    spawnCrate(world, 889, 498, 52);
    spawnVehicle(world, 210, 545);
    for (const s of [{ x: 985, y: 400 }, { x: 1045, y: 400 }, { x: 1105, y: 400 }]) {
      world.starParts.push(spawnCrate(world, s.x, s.y - 28, 52, { star: true, mass: 1.6 }));
    }
    game.ghost = { kind: 'beamWood', x1: 670, y1: 600, x2: 760, y2: 600 };
    game.selected = 'beamWood';
    runFor(world, 0.12);
    return { label: 'BUILD MODE — drag a beam to span the canyon', sub: 'Wood Beam selected • 90 px • snaps to 15°' };
  }

  if (name === 'collapse') {
    // A tall crate tower with a bomb at its foot, caught mid-blast: debris
    // flying, the tower leaning, a beam snapping.
    buildDemoScene(world);
    spawnCrate(world, 880, 610, 56);
    spawnCrate(world, 880, 554, 56);
    spawnCrate(world, 880, 498, 56);
    spawnCrate(world, 880, 442, 52);
    spawnBeamWood(world, 852, 418, 908, 418);
    spawnCrate(world, 880, 392, 52);
    spawnBomb(world, 880, 620);
    world.bombs[world.bombs.length - 1].fuse = 0.05;
    runFor(world, 0.6);
    detonateAll(world);
    runFor(world, 0.3);
    return { label: 'BOOM — the tower comes down!', sub: 'Bombs break beams • debris flies • rebuild and try again' };
  }

  if (name === 'stars') {
    // Bridge test passed and stars knocked down: the ball rests by the green
    // flag, the scaffold is empty, the star banner shows. A bomb on the
    // perch blasts the star crates off it for real — dropped balls just sat
    // on top of the crates and never tipped them off, so the label lied.
    // The bomb sits high (340) so its break radius clears the tower top.
    buildDemoScene(world);
    startBridgeTest(world);
    runFor(world, 3.4);
    spawnBomb(world, 1045, 340);
    world.bombs[world.bombs.length - 1].fuse = 0.05;
    runFor(world, 2.0);
    return { label: '★ BRIDGE HELD!  ★ ALL STARS DOWN!', sub: '2 of 3 challenges complete — the yard is yours' };
  }

  // cover: the full demo scene in motion — the bridge-test ball mid-crossing,
  // vehicle driving back across the bridge, tower standing, stars on the
  // scaffold. 1.1 s puts the ball on the bridge deck (at 1.8 s it has
  // already passed the flag and the middle of the yard reads empty).
  buildDemoScene(world);
  world.motorOn = true;
  startBridgeTest(world);
  runFor(world, 1.1);
  return { label: 'CRASHYARD — build it, break it, blast it', sub: 'Bridge • Tower • Stars — 3 challenges, 140 parts, zero rules but physics' };
}
