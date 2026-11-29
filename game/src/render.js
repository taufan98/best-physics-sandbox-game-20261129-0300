// Rendering: the whole look of Crashyard on one canvas — sky, yard, parts,
// effects, and the HUD (title, challenge panel, toolbar, sliders, notices).
// Every frame it also registers the clickable regions input.js hit-tests.
import { VIEW, PARTS, TOOLS, CHALLENGES, MATERIAL, GROUND_Y, GAP_LEFT, GAP_RIGHT, PIT_Y, TOWER_LINE_Y, FLAG_X } from './config.js';
import { clamp } from './random.js';
import { starsEarned } from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStarShape(ctx, x, y, r, color) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(angle) * rad;
    const py = y + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

/** Draw the sky, sun, clouds and distant hills. */
function drawBackground(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#7ec3ee');
  sky.addColorStop(0.55, '#bfe3f7');
  sky.addColorStop(1, '#f7e8c8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Sun with a soft halo.
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.arc(1120, 84, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 243, 176, 0.35)';
  ctx.beginPath();
  ctx.arc(1120, 84, 66, 0, Math.PI * 2);
  ctx.fill();

  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 280 + time * 12) % 1500) - 110;
    const cy = 60 + i * 34;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 62, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 40, cy + 6, 44, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant hills.
  ctx.fillStyle = '#8fbf7f';
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.quadraticCurveTo(220, 470, 460, 545);
  ctx.quadraticCurveTo(700, 610, 900, 540);
  ctx.quadraticCurveTo(1120, 480, 1280, 560);
  ctx.lineTo(1280, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fill();
}

/** Draw the static yard: ground, canyon, ramp, scaffold, flag, tower line. */
function drawYard(ctx, world) {
  // Pit.
  ctx.fillStyle = '#5a3d24';
  ctx.fillRect(GAP_LEFT, GROUND_Y, GAP_RIGHT - GAP_LEFT, PIT_Y - GROUND_Y);
  ctx.fillStyle = '#3d2812';
  ctx.fillRect(GAP_LEFT, PIT_Y - 8, GAP_RIGHT - GAP_LEFT, 8);
  // Ground slabs.
  for (const [x1, x2] of [[0, GAP_LEFT], [GAP_RIGHT, VIEW.width]]) {
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(x1, GROUND_Y, x2 - x1, VIEW.height - GROUND_Y);
    ctx.fillStyle = '#5da244';
    ctx.fillRect(x1, GROUND_Y, x2 - x1, 12);
    ctx.fillStyle = '#4c8a38';
    for (let x = x1 + 14; x < x2; x += 46) {
      ctx.fillRect(x, GROUND_Y + 2, 4, 8);
    }
  }
  // Launch ramp.
  ctx.strokeStyle = '#8d99a8';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(60, 560);
  ctx.lineTo(330, GROUND_Y);
  ctx.stroke();
  ctx.strokeStyle = '#5d6875';
  ctx.lineWidth = 2;
  for (let i = 1; i < 5; i++) {
    const t = i / 5;
    const x = 60 + (330 - 60) * t;
    const y = 560 + (GROUND_Y - 560) * t;
    ctx.beginPath();
    ctx.moveTo(x, y - 8);
    ctx.lineTo(x + 10, y + 8);
    ctx.stroke();
  }
  // Scaffold.
  ctx.strokeStyle = '#6d4a12';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(950, GROUND_Y);
  ctx.lineTo(950, 428);
  ctx.moveTo(1140, GROUND_Y);
  ctx.lineTo(1140, 428);
  ctx.moveTo(940, 428);
  ctx.lineTo(1150, 428);
  ctx.stroke();
  ctx.strokeStyle = '#96691f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(950, 500);
  ctx.lineTo(1140, 560);
  ctx.moveTo(1140, 500);
  ctx.lineTo(950, 560);
  ctx.stroke();
  // Green flag: the bridge test finish line.
  ctx.strokeStyle = '#2c7a2c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(FLAG_X, GROUND_Y);
  ctx.lineTo(FLAG_X, GROUND_Y - 64);
  ctx.stroke();
  ctx.fillStyle = '#37b24d';
  ctx.beginPath();
  ctx.moveTo(FLAG_X, GROUND_Y - 64);
  ctx.lineTo(FLAG_X + 42, GROUND_Y - 52);
  ctx.lineTo(FLAG_X, GROUND_Y - 40);
  ctx.closePath();
  ctx.fill();
  // Tower banner line.
  ctx.strokeStyle = 'rgba(217, 79, 61, 0.85)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(820, TOWER_LINE_Y);
  ctx.lineTo(1240, TOWER_LINE_Y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#d94f3d';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('TOWER LINE', 1140, TOWER_LINE_Y - 8);
}

/** Draw one part from its particles and draw descriptor. */
function drawPart(ctx, part) {
  const d = part.draw;
  const mat = MATERIAL[d.material] ?? MATERIAL.wood;
  if (part.kind === 'beamWood' || part.kind === 'beamSteel') {
    const [a, b] = part.particles;
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const len = Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y));
    // A snapped beam is two stubs, not a beam stretched across the yard:
    // when its constraint breaks the joints fly apart, and drawing the full
    // line between them paints a giant beam over the whole screen (the
    // collapse shot used to be nothing but those). Each stub is 26 px from
    // its joint back along the beam.
    const broken = part.constraints[0] && part.constraints[0].broken;
    const drawLen = broken ? Math.min(26, len / 2) : len;
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    const ux = len > 0.01 ? (b.x - a.x) / len : 1;
    const uy = len > 0.01 ? (b.y - a.y) / len : 0;
    ctx.save();
    if (broken) {
      // Two stubs: one at each joint, pointing at each other.
      for (const [jx, jy, s] of [[a.x, a.y, 1], [b.x, b.y, -1]]) {
        ctx.save();
        ctx.translate(jx + ux * s * drawLen / 2, jy + uy * s * drawLen / 2);
        ctx.rotate(angle);
        ctx.fillStyle = mat.fill;
        roundRect(ctx, -drawLen / 2, -d.width / 2, drawLen, d.width, 5);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = mat.fill;
    roundRect(ctx, -len / 2, -d.width / 2, len, d.width, 5);
    ctx.fill();
    ctx.fillStyle = mat.light;
    ctx.fillRect(-len / 2 + 4, -d.width / 2 + 2, len - 8, 3);
    ctx.fillStyle = mat.dark;
    ctx.fillRect(-len / 2 + 4, d.width / 2 - 5, len - 8, 3);
    if (d.material === 'wood') {
      ctx.strokeStyle = mat.dark;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-len / 2 + 8, 0);
      ctx.lineTo(len / 2 - 8, 0);
      ctx.stroke();
    }
    ctx.fillStyle = mat.dark;
    ctx.beginPath();
    ctx.arc(-len / 2 + 6, 0, 3.5, 0, Math.PI * 2);
    ctx.arc(len / 2 - 6, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (part.kind === 'crate' || part.kind === 'star') {
    const pts = part.particles;
    // A shattered crate's four corners fly apart: drawing the quad between
    // them paints a giant polygon over the whole screen (the collapse and
    // stars shots used to be nothing but those). If any edge snapped, draw
    // each corner as a small debris square instead. Edges are constraints
    // 0-3 (4-5 are the diagonals, then the welds).
    const shattered = part.constraints.slice(0, 4).some((c) => c && c.broken);
    if (shattered) {
      ctx.fillStyle = mat.fill;
      for (const p of pts) ctx.fillRect(p.x - 7, p.y - 7, 14, 14);
      return;
    }
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = mat.fill;
    ctx.fill();
    ctx.strokeStyle = mat.line;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[2].x, pts[2].y);
    ctx.moveTo(pts[1].x, pts[1].y);
    ctx.lineTo(pts[3].x, pts[3].y);
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 2;
    ctx.stroke();
    if (part.kind === 'star') {
      const cx = (pts[0].x + pts[2].x) / 2;
      const cy = (pts[0].y + pts[2].y) / 2;
      drawStarShape(ctx, cx, cy, 13, '#fff0a0');
      ctx.strokeStyle = '#8a6400';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    return;
  }
  if (part.kind === 'ballIron' || part.kind === 'ballBouncy') {
    const p = part.particles[0];
    ctx.beginPath();
    ctx.arc(p.x, p.y, d.radius, 0, Math.PI * 2);
    ctx.fillStyle = mat.fill;
    ctx.fill();
    ctx.strokeStyle = mat.line;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x - 6, p.y - 7, 6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fill();
    return;
  }
  if (part.kind === 'wheel') {
    const p = part.particles[0];
    ctx.beginPath();
    ctx.arc(p.x, p.y, d.radius, 0, Math.PI * 2);
    ctx.fillStyle = mat.fill;
    ctx.fill();
    ctx.strokeStyle = mat.line;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#c3cedb';
    ctx.fill();
    ctx.strokeStyle = '#3d454f';
    ctx.lineWidth = 2;
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = p.spin + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(a) * (d.radius - 3), p.y + Math.sin(a) * (d.radius - 3));
      ctx.strokeStyle = '#8d99a8';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    return;
  }
  if (part.kind === 'rope') {
    // Draw only the links that are still intact: a snapped link's joints fly
    // apart, and drawing the whole polyline would paint a rope stretched
    // across the yard (same as the beam bug above).
    ctx.strokeStyle = mat.fill;
    ctx.lineWidth = 4;
    for (let i = 0; i < part.particles.length - 1; i++) {
      if (part.constraints[i] && part.constraints[i].broken) continue;
      ctx.beginPath();
      ctx.moveTo(part.particles[i].x, part.particles[i].y);
      ctx.lineTo(part.particles[i + 1].x, part.particles[i + 1].y);
      ctx.stroke();
    }
    ctx.fillStyle = mat.dark;
    for (const p of part.particles) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (part.kind === 'spring') {
    const [a, b] = part.particles;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const coils = 7;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    for (let i = 1; i < coils * 2; i++) {
      const t = i / (coils * 2);
      const off = (i % 2 === 0 ? 0 : 9) * (i % 4 === 1 ? 1 : -1);
      ctx.lineTo(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
    }
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = mat.fill;
    ctx.lineWidth = 3;
    ctx.stroke();
    return;
  }
  if (part.kind === 'bomb') {
    const p = part.particles[0];
    ctx.beginPath();
    ctx.arc(p.x, p.y, d.radius, 0, Math.PI * 2);
    ctx.fillStyle = mat.fill;
    ctx.fill();
    ctx.strokeStyle = mat.line;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x - 5, p.y - 6, 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fill();
    // Fuse spark.
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(p.x + 8, p.y - 14, 4, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
}

/** Draw debris, shockwave rings and floating notices. */
function drawEffects(ctx, world) {
  for (const fx of world.effects) {
    if (fx.kind === 'debris') {
      ctx.globalAlpha = clamp(fx.life / fx.maxLife, 0, 1);
      ctx.fillStyle = fx.color;
      ctx.fillRect(fx.x - fx.size / 2, fx.y - fx.size / 2, fx.size, fx.size);
    } else if (fx.kind === 'ring') {
      const t = 1 - fx.life / fx.maxLife;
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 5 * (1 - t) + 1;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, 12 + t * 150, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

/** Draw the ghost preview while the player drags a part into place. */
function drawGhost(ctx, game) {
  const g = game.ghost;
  if (!g) return;
  ctx.save();
  ctx.globalAlpha = 0.65;
  const mat = MATERIAL[{ beamWood: 'wood', beamSteel: 'steel', rope: 'rope', spring: 'spring' }[g.kind] ?? 'wood'];
  if (g.kind === 'beamWood' || g.kind === 'beamSteel' || g.kind === 'rope' || g.kind === 'spring') {
    ctx.strokeStyle = mat.fill;
    ctx.lineWidth = g.kind === 'rope' ? 4 : 12;
    ctx.beginPath();
    ctx.moveTo(g.x1, g.y1);
    ctx.lineTo(g.x2, g.y2);
    ctx.stroke();
    const len = Math.sqrt((g.x2 - g.x1) * (g.x2 - g.x1) + (g.y2 - g.y1) * (g.y2 - g.y1));
    ctx.fillStyle = '#1c1e22';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`${Math.round(len)} px`, (g.x1 + g.x2) / 2 + 10, (g.y1 + g.y2) / 2 - 10);
  } else {
    ctx.fillStyle = mat.fill;
    ctx.beginPath();
    ctx.arc(g.x1, g.y1, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The HUD: title, stars, challenge panel, toolbar, sliders and buttons.
 *  Registers every clickable region into game.uiRegions. */
function drawHud(ctx, game, actions) {
  const world = game.world;
  game.uiRegions = [];
  const addRegion = (x, y, w, h, action) => {
    game.uiRegions.push({ x, y, w, h, action });
  };

  // Top bar.
  ctx.fillStyle = 'rgba(20, 28, 40, 0.82)';
  roundRect(ctx, 12, 10, 420, 56, 10);
  ctx.fill();
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('CRASHYARD', 26, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Build it. Break it. Blast it.', 26, 56);
  // Stars earned.
  const earned = starsEarned(world);
  for (let i = 0; i < 3; i++) {
    drawStarShape(ctx, 372 + i * 26, 30, 11, i < earned ? '#ffd94a' : 'rgba(255,255,255,0.25)');
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`${earned}/3`, 396, 56);

  // Challenge panel (top right).
  const challenge = CHALLENGES.find((c) => c.id === world.challenge);
  ctx.fillStyle = 'rgba(20, 28, 40, 0.82)';
  roundRect(ctx, 828, 10, 440, 130, 10);
  ctx.fill();
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`CHALLENGE: ${challenge.name}`, 844, 32);
  ctx.fillStyle = '#ffffff';
  ctx.font = '13px system-ui, sans-serif';
  wrapText(ctx, challenge.goal, 844, 52, 408, 17);
  ctx.fillStyle = '#bfe3f7';
  ctx.font = 'italic 12px system-ui, sans-serif';
  ctx.fillText(challenge.tip, 844, 128);
  // Challenge tabs.
  CHALLENGES.forEach((c, i) => {
    const x = 844 + i * 96;
    const active = c.id === world.challenge;
    ctx.fillStyle = active ? '#ffd94a' : 'rgba(255,255,255,0.18)';
    roundRect(ctx, x, 88, 88, 20, 6);
    ctx.fill();
    ctx.fillStyle = active ? '#1c1e22' : '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(c.short, x + 10, 102);
    addRegion(x, 88, 88, 20, () => actions.setChallenge(c.id));
  });

  // Control buttons row (below the top bar, left).
  const buttons = [
    { label: world.running ? '❚❚ Pause' : '▶ Play', action: actions.toggleRun, w: 92 },
    { label: world.motorOn ? 'Motor: ON' : 'Motor: OFF', action: actions.toggleMotor, w: 104 },
    { label: 'Test Bridge', action: actions.testBridge, w: 104 },
    { label: '💥 Detonate', action: actions.detonate, w: 110 },
    { label: '↺ Reset', action: actions.reset, w: 84 },
    { label: 'Clear', action: actions.clear, w: 70 },
    { label: game.sound.muted ? '🔇 Muted' : '🔊 Sound', action: actions.toggleSound, w: 96 },
  ];
  let bx = 12;
  for (const b of buttons) {
    ctx.fillStyle = 'rgba(20, 28, 40, 0.75)';
    roundRect(ctx, bx, 74, b.w, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(b.label, bx + 10, 94);
    addRegion(bx, 74, b.w, 30, b.action);
    bx += b.w + 6;
  }

  // Gravity + wind sliders, under the challenge panel (clear sky there).
  drawSlider(ctx, game, actions, 828, 148, 208, 'Gravity', world.gravity, 300, 3000, (v) => actions.setGravity(v));
  drawSlider(ctx, game, actions, 1052, 148, 208, 'Wind', world.wind, -600, 600, (v) => actions.setWind(v));
  ctx.fillStyle = '#ffffff';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`Parts: ${world.parts.length}/140  •  Breaks: ${world.collapsed}`, 828, 196);

  // Toolbar (bottom): parts then tools.
  const barY = VIEW.height - 92;
  ctx.fillStyle = 'rgba(20, 28, 40, 0.88)';
  ctx.fillRect(0, barY, VIEW.width, 92);
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('BUILD  •  click a part, then drag it into the yard  •  Shift = free place, Alt = free angle', 16, barY + 16);
  let tx = 12;
  const all = [...PARTS.map((p) => ({ ...p, isTool: false })), ...TOOLS.map((t) => ({ ...t, isTool: true }))];
  for (const item of all) {
    const w = item.isTool ? 76 : 104;
    const active = game.selected === item.kind;
    ctx.fillStyle = active ? '#ffd94a' : 'rgba(255,255,255,0.14)';
    roundRect(ctx, tx, barY + 24, w, 56, 8);
    ctx.fill();
    ctx.fillStyle = active ? '#1c1e22' : '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(item.label, tx + 8, barY + 46);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = active ? '#4a4a3a' : '#bfe3f7';
    ctx.fillText(`[${item.key.toUpperCase()}]`, tx + 8, barY + 66);
    drawPartSwatch(ctx, item.kind, tx + w - 26, barY + 52);
    addRegion(tx, barY + 24, w, 56, () => actions.selectPart(item.kind));
    tx += w + 6;
  }

  // Hint line for the selected tool.
  const selected = [...PARTS, ...TOOLS].find((p) => p.kind === game.selected);
  if (selected) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`▶ ${selected.label}: ${selected.hint}`, 16, barY + 88 - 6);
  }
  if (game.flash) {
    ctx.fillStyle = '#ff8a70';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(game.flash, 700, barY + 82);
  }

  // Floating notices.
  ctx.textAlign = 'center';
  world.notices.forEach((n, i) => {
    ctx.globalAlpha = clamp(n.life, 0, 1);
    ctx.fillStyle = 'rgba(20, 28, 40, 0.85)';
    roundRect(ctx, 440, 140 + i * 40, 400, 32, 8);
    ctx.fill();
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(n.text, 640, 161 + i * 40);
  });
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}

/** Wrap one line of text into the panel width. */
function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  ctx.fillText(line, x, cy);
}

/** A small slider with a draggable thumb (click sets the value). */
function drawSlider(ctx, game, actions, x, y, w, label, value, min, max, setValue) {
  ctx.fillStyle = 'rgba(20, 28, 40, 0.75)';
  roundRect(ctx, x, y, w, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(label, x + 8, y + 19);
  const trackX = x + 62;
  const trackW = w - 70;
  const t = (value - min) / (max - min);
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(trackX, y + 13, trackW, 4);
  ctx.fillStyle = '#ffd94a';
  ctx.fillRect(trackX, y + 13, trackW * t, 4);
  ctx.beginPath();
  ctx.arc(trackX + trackW * t, y + 15, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  game.uiRegions.push({
    x: trackX - 6, y: y + 4, w: trackW + 12, h: 22,
    action: () => {
      const hover = game.hover ?? { x: trackX + trackW * t, y: y + 15 };
      const nt = clamp((hover.x - trackX) / trackW, 0, 1);
      setValue(min + nt * (max - min));
    },
  });
}

/** A tiny icon of a part drawn inside its toolbar button. */
function drawPartSwatch(ctx, kind, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'beamWood' || kind === 'beamSteel') {
    ctx.fillStyle = kind === 'beamWood' ? '#b07a3f' : '#8d99a8';
    ctx.fillRect(-14, -4, 28, 8);
  } else if (kind === 'crate' || kind === 'star') {
    ctx.fillStyle = kind === 'star' ? '#ffd94a' : '#c98f3d';
    ctx.fillRect(-9, -9, 18, 18);
  } else if (kind === 'ballIron') {
    ctx.fillStyle = '#4a4f57';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'ballBouncy') {
    ctx.fillStyle = '#d94f3d';
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'wheel') {
    ctx.fillStyle = '#2b2b30';
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c3cedb';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'rope') {
    ctx.strokeStyle = '#d8c08a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-12, -8);
    ctx.quadraticCurveTo(0, 10, 12, -8);
    ctx.stroke();
  } else if (kind === 'spring') {
    ctx.strokeStyle = '#d94f3d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(-6, -7);
    ctx.lineTo(0, 7);
    ctx.lineTo(6, -7);
    ctx.lineTo(12, 0);
    ctx.stroke();
  } else if (kind === 'bomb') {
    ctx.fillStyle = '#23232a';
    ctx.beginPath();
    ctx.arc(0, 2, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(6, -8, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'grab') {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('✋', -8, 5);
  } else if (kind === 'erase') {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('✕', -6, 5);
  } else if (kind === 'pin') {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('📌', -8, 5);
  }
  ctx.restore();
}

/** Draw everything for one frame. */
export function renderGame(ctx, game, actions) {
  const world = game.world;
  ctx.save();
  if (world.shake > 0) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawBackground(ctx, world.time);
  drawYard(ctx, world);
  for (const part of world.parts) drawPart(ctx, part);
  // Pinned joints show a small nail.
  ctx.fillStyle = '#1c1e22';
  for (const p of world.particles) {
    if (p.pinned) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd94a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  // Grab line.
  if (world.grab) {
    ctx.strokeStyle = 'rgba(255, 217, 74, 0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(world.grab.particle.x, world.grab.particle.y);
    ctx.lineTo(world.grab.x, world.grab.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  drawEffects(ctx, world);
  drawGhost(ctx, game);
  ctx.restore();
  drawHud(ctx, game, actions);
  if (!world.running) {
    ctx.fillStyle = 'rgba(20, 28, 40, 0.55)';
    ctx.fillRect(0, 110, VIEW.width, 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('❚❚  PAUSED — press Space to resume', VIEW.width / 2, 137);
    ctx.textAlign = 'left';
  }
}
