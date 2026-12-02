// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred, the margin
// filled with the backdrop colour. Canvas 2D throughout — every sprite is
// drawn, nothing is loaded. The starfield comes from a fixed seed, and the
// screen shake is a sine of elapsed time, so a staged frame is identical
// every time it is rendered from the same world.

import { EMBER_COLORS, FIELD, FONT, LIVES, PALETTE } from './config.js';
import { createRandom } from './random.js';
import { KIND_EMBER, KIND_NOVA, KIND_SHARD } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };
const HEART = { size: 26, gap: 10 };
const STAR_COUNT = 130;

/** Fixed-seed stars, so the night sky never changes between renders. */
const STARS = (() => {
  const random = createRandom(20261201);
  const stars = [];
  for (let index = 0; index < STAR_COUNT; index += 1) {
    stars.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height * 0.82,
      radius: 0.6 + random() * 1.7,
      phase: random() * Math.PI * 2,
      speed: 0.6 + random() * 1.8,
    });
  }
  return stars;
})();

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function glowCircle(x, y, radius, color, alpha) {
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius * 2.6);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    context.globalAlpha = alpha;
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(x, y, radius * 2.6, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
  }

  function drawSky(state) {
    const sky = context.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    // Aurora ribbons drifting with elapsed time.
    for (let band = 0; band < 3; band += 1) {
      const baseY = 90 + band * 70;
      const hue = ['rgba(61, 220, 132, 0.07)', 'rgba(179, 136, 255, 0.07)', 'rgba(56, 182, 255, 0.06)'][band];
      context.fillStyle = hue;
      context.beginPath();
      context.moveTo(0, baseY);
      for (let x = 0; x <= FIELD.width; x += 64) {
        const wave = Math.sin(x / 260 + state.elapsed * 0.35 + band * 2.1) * 26;
        context.lineTo(x, baseY + wave);
      }
      for (let x = FIELD.width; x >= 0; x -= 64) {
        const wave = Math.sin(x / 260 + state.elapsed * 0.35 + band * 2.1) * 26;
        context.lineTo(x, baseY + 26 + wave);
      }
      context.closePath();
      context.fill();
    }

    // Twinkling stars (two parallax speeds, purely from elapsed time).
    for (let index = 0; index < STARS.length; index += 1) {
      const star = STARS[index];
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(state.elapsed * star.speed + star.phase));
      context.globalAlpha = twinkle;
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;

    // The forge floor.
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.groundLine;
    context.fillRect(0, FIELD.groundY, FIELD.width, 3);
  }

  function drawEmberTrail(ember, color) {
    for (let t = ember.trail.length - 1; t >= 0; t -= 1) {
      const point = ember.trail[t];
      if (point.y < -100) continue;
      const alpha = 0.28 * (1 - t / ember.trail.length);
      context.globalAlpha = alpha;
      context.fillStyle = color;
      context.beginPath();
      context.arc(point.x, point.y, ember.radius * (0.55 - t * 0.06), 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawShard(ember) {
    context.save();
    context.translate(ember.x, ember.y);
    context.rotate(ember.angle);
    context.fillStyle = '#12081f';
    context.strokeStyle = '#ff4d6d';
    context.lineWidth = 2.5;
    context.beginPath();
    const spikes = 8;
    for (let index = 0; index < spikes * 2; index += 1) {
      const angle = (index / (spikes * 2)) * Math.PI * 2;
      const radius = index % 2 === 0 ? ember.radius + 7 : ember.radius * 0.45;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
    context.fill();
    context.stroke();
    context.fillStyle = '#ff4d6d';
    context.beginPath();
    context.arc(0, 0, 4.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
    glowCircle(ember.x, ember.y, ember.radius, '#ff4d6d', 0.16);
  }

  function drawNova(ember, state) {
    const pulse = 1 + 0.18 * Math.sin(state.elapsed * 9);
    glowCircle(ember.x, ember.y, ember.radius * pulse, '#ffd75e', 0.55);
    context.save();
    context.translate(ember.x, ember.y);
    context.rotate(ember.angle * 0.6);
    context.fillStyle = '#fff3b0';
    context.beginPath();
    for (let index = 0; index < 8; index += 1) {
      const angle = (index / 8) * Math.PI * 2;
      const radius = index % 2 === 0 ? ember.radius * 1.5 * pulse : ember.radius * 0.5;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
    context.fill();
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(0, 0, ember.radius * 0.42, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawEmber(ember) {
    const colour = EMBER_COLORS[ember.color];
    drawEmberTrail(ember, colour.main);
    glowCircle(ember.x, ember.y, ember.radius, colour.main, 0.5);
    context.fillStyle = colour.main;
    context.beginPath();
    context.arc(ember.x, ember.y, ember.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = colour.glow;
    context.beginPath();
    context.arc(ember.x - ember.radius * 0.3, ember.y - ember.radius * 0.35, ember.radius * 0.45, 0, Math.PI * 2);
    context.fill();
  }

  function drawParticles(state) {
    for (let index = 0; index < state.particles.length; index += 1) {
      const particle = state.particles[index];
      if (!particle.active) continue;
      context.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      context.fillStyle = particle.color;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawCrucible(state) {
    const player = state.player;
    const colour = EMBER_COLORS[player.target];
    const cx = player.x + player.width / 2;
    const flicker = Math.sin(state.elapsed * 11) * 2 + Math.sin(state.elapsed * 23) * 1.2;

    // Target-colour glow under the crucible.
    glowCircle(cx, player.y + player.height / 2, player.width * 0.42, colour.main, 0.4);

    // The bowl: a wide rim, a tapering body, a glowing forge mouth.
    context.fillStyle = '#241a3d';
    context.strokeStyle = colour.main;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(player.x, player.y + 6);
    context.lineTo(player.x + player.width, player.y + 6);
    context.lineTo(player.x + player.width - 18, player.y + player.height);
    context.lineTo(player.x + 18, player.y + player.height);
    context.closePath();
    context.fill();
    context.stroke();

    // Rim highlight in the target colour.
    context.fillStyle = colour.main;
    context.fillRect(player.x - 4, player.y, player.width + 8, 9);
    context.fillStyle = colour.glow;
    context.fillRect(player.x - 4, player.y, player.width + 8, 3);

    // Fire licking inside the bowl, tinted by the target colour.
    const flameHeight = 16 + flicker;
    const flame = context.createLinearGradient(0, player.y + 10, 0, player.y - flameHeight);
    flame.addColorStop(0, colour.main);
    flame.addColorStop(1, '#ffd75e');
    context.fillStyle = flame;
    context.beginPath();
    context.moveTo(cx - 26, player.y + 8);
    context.quadraticCurveTo(cx - 12, player.y - flameHeight, cx, player.y - flameHeight * 0.4);
    context.quadraticCurveTo(cx + 12, player.y - flameHeight, cx + 26, player.y + 8);
    context.closePath();
    context.fill();

    // Blinking while invulnerable after a shard hit.
    if (player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2 === 0) {
      context.globalAlpha = 0.35;
      context.fillStyle = '#ffffff';
      context.fillRect(player.x - 4, player.y, player.width + 8, player.height);
      context.globalAlpha = 1;
    }

    // Target colour name stamped on the bowl.
    text(colour.name, cx, player.y + player.height - 12, 15, '#ffffff', 'center');
  }

  function drawHeart(x, y, filled) {
    context.save();
    context.translate(x, y);
    context.scale(HEART.size / 26, HEART.size / 26);
    context.fillStyle = filled ? '#ff4d6d' : 'rgba(255, 77, 109, 0.22)';
    context.strokeStyle = filled ? '#ff8fa3' : 'rgba(255, 143, 163, 0.4)';
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(13, 23);
    context.bezierCurveTo(2, 14, 0, 8, 4, 4);
    context.bezierCurveTo(7, 1, 11, 3, 13, 7);
    context.bezierCurveTo(15, 3, 19, 1, 22, 4);
    context.bezierCurveTo(26, 8, 24, 14, 13, 23);
    context.closePath();
    context.fill();
    context.stroke();
    context.restore();
  }

  function drawHud(state) {
    const colour = EMBER_COLORS[state.player.target];
    // Top bar: a dark ribbon so the HUD reads over any sky.
    context.fillStyle = 'rgba(7, 10, 30, 0.55)';
    context.fillRect(0, 0, FIELD.width, 76);

    // Lives: hearts in the top-left corner.
    text('LIVES', 24, 32, 16, PALETTE.muted, 'left');
    for (let life = 0; life < LIVES; life += 1) {
      drawHeart(30 + life * (HEART.size + HEART.gap), 44, life < state.lives);
    }

    // Score: big, centred at the top.
    text(scoreLabel(state.score), FIELD.width / 2, 40, 34, PALETTE.text, 'center');
    // Combo meter under the score.
    const comboWidth = 150;
    const comboX = FIELD.width / 2 - comboWidth / 2;
    context.fillStyle = 'rgba(255,255,255,0.16)';
    context.fillRect(comboX, 50, comboWidth, 7);
    if (state.combo > 0) {
      context.fillStyle = colour.main;
      context.fillRect(comboX, 50, Math.min(1, state.combo / 20) * comboWidth, 7);
      text(`COMBO x${state.combo}`, FIELD.width / 2, 72, 14, colour.glow, 'center');
    } else {
      text('COMBO x0 — catch the target colour', FIELD.width / 2, 72, 14, PALETTE.muted, 'center');
    }

    // Wave: top-right corner.
    text(waveLabel(state.wave), FIELD.width - 24, 40, 30, PALETTE.text, 'right');
    text(`${state.catches}/${state.quota} caught`, FIELD.width - 24, 66, 15, PALETTE.muted, 'right');

    // Target chip: the colour the crucible is attuned to, shown large.
    const chipX = FIELD.width / 2 + 190;
    context.fillStyle = 'rgba(7, 10, 30, 0.65)';
    context.fillRect(chipX, 12, 168, 52);
    context.strokeStyle = colour.main;
    context.lineWidth = 2;
    context.strokeRect(chipX, 12, 168, 52);
    text('TARGET', chipX + 14, 32, 13, PALETTE.muted, 'left');
    context.fillStyle = colour.main;
    context.beginPath();
    context.arc(chipX + 24, 50, 9, 0, Math.PI * 2);
    context.fill();
    text(colour.name, chipX + 40, 56, 18, colour.glow, 'left');

    // Mute hint, bottom-left, small.
    text(state.muted ? 'M — SOUND OFF' : 'M — MUTE', 24, FIELD.height - 16, 13, PALETTE.muted, 'left');
  }

  function drawBanner(state) {
    if (state.bannerLife <= 0 || state.banner === '') return;
    const alpha = Math.min(1, state.bannerLife / 0.6);
    context.globalAlpha = alpha;
    text(state.banner, FIELD.width / 2, 150, 34, '#ffd75e', 'center');
    context.globalAlpha = 1;
  }

  function drawPopups(state) {
    for (let index = 0; index < state.popups.length; index += 1) {
      const item = state.popups[index];
      if (!item.active) continue;
      context.globalAlpha = Math.max(0, Math.min(1, item.life * 1.6));
      text(item.text, item.x, item.y, item.size, item.color, 'center');
    }
    context.globalAlpha = 1;
  }

  function drawField(state) {
    drawSky(state);
    for (let index = 0; index < state.embers.length; index += 1) {
      const ember = state.embers[index];
      if (!ember.active) continue;
      if (ember.kind === KIND_SHARD) drawShard(ember);
      else if (ember.kind === KIND_NOVA) drawNova(ember, state);
      else drawEmber(ember);
    }
    drawParticles(state);
    drawCrucible(state);
    drawPopups(state);
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    text(title, FIELD.width / 2, y + 82, 52, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 42, 24, PALETTE.gold, 'center');
  }

  const TITLE_LINES = [
    'Catch the embers that match your crucible.',
    'Wrong colour: combo lost. Void shard: a life lost.',
    'SPACE or CLICK changes your target colour.',
    'Move with ← → or A D — or the mouse.  P pauses.',
    '',
  ];
  const PAUSED_LINES = ['The embers will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Screen shake: a sine of elapsed time, so staged frames stay identical.
    const shakeX = state.shake * 9 * Math.sin(state.elapsed * 91);
    const shakeY = state.shake * 7 * Math.sin(state.elapsed * 113 + 1.7);
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawField(state);
    if (state.flash > 0) {
      context.globalAlpha = state.flash * 0.5;
      context.fillStyle = '#ff4d6d';
      context.fillRect(-20, -20, FIELD.width + 40, FIELD.height + 40);
      context.globalAlpha = 1;
    }
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = best > 0 ? bestLabel(best) : 'No forge runs yet — be the first.';
      drawPanel('EMBERFALL', TITLE_LINES, 'Press ENTER or click to light the forge');
      return;
    }
    drawHud(state);
    drawBanner(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', PAUSED_LINES, 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      OVER_LINES[2] = state.bestCombo > 0 ? `Best combo x${state.bestCombo} — Wave ${state.wave}` : `Reached wave ${state.wave}`;
      drawPanel('THE FORGE GOES DARK', OVER_LINES, 'Press ENTER or R to forge again', '#ff4d6d');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
