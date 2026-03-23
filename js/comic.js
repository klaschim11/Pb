/* ════════════════════════════════════════════════════════
   comic.js – Canvas Drawing Engine (Manga/Anime Stil)
   ════════════════════════════════════════════════════════ */

'use strict';

/* ── Farbpalette ─────────────────────────────────────── */
const C = {
  ink:    '#0a0a0a',
  paper:  '#f5f0e8',
  red:    '#d9001b',
  yellow: '#f7c948',
  blue:   '#0057b7',
  white:  '#ffffff',
  gray:   '#c0bab0',
};

/* ── Hilfsfunktionen ─────────────────────────────────── */
function lerp(a, b, t) { return a + (b - a) * t; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function rand(a, b) { return a + Math.random() * (b - a); }
function randInt(a, b) { return Math.floor(rand(a, b + 1)); }

/* ── Speed Lines (radial) ────────────────────────────── */
function drawSpeedLines(ctx, cx, cy, count, r0, r1, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  const step = (Math.PI * 2) / count;
  for (let i = 0; i < count; i++) {
    const angle  = i * step;
    const spread = step * 0.35;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle - spread) * r0, cy + Math.sin(angle - spread) * r0);
    ctx.lineTo(cx + Math.cos(angle          ) * r1, cy + Math.sin(angle          ) * r1);
    ctx.lineTo(cx + Math.cos(angle + spread ) * r0, cy + Math.sin(angle + spread ) * r0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/* ── Halftone-Raster ─────────────────────────────────── */
function drawHalftone(ctx, x, y, w, h, spacing, dotR, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  const cols = Math.ceil(w / spacing) + 1;
  const rows = Math.ceil(h / spacing) + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const px = x + c * spacing + (r % 2) * (spacing * 0.5);
      const py = y + r * spacing;
      ctx.beginPath();
      ctx.arc(px, py, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/* ── Impact-Flash ────────────────────────────────────── */
function drawImpactFlash(ctx, w, h, strength) {
  if (strength <= 0) return;
  ctx.save();
  ctx.globalAlpha = clamp(strength * 0.7, 0, 0.85);
  ctx.fillStyle = C.white;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/* ── Panel-Rahmen ────────────────────────────────────── */
function drawPanelBorder(ctx, x, y, w, h, lw, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth   = lw;
  ctx.strokeRect(x + lw * 0.5, y + lw * 0.5, w - lw, h - lw);
  ctx.restore();
}

/* ── Action-Wort (POW! BAM! etc.) ────────────────────── */
const ACTION_WORDS = [
  'ドカーン！', 'バーン！', 'ガーン！', 'ズドーン！',
  'POW!', 'BOOM!', 'CRASH!', 'WHAM!', 'ZAP!', 'SMASH!',
];
let _awIdx = 0;
function drawActionWord(ctx, cx, cy, scale, alpha, color) {
  const word = ACTION_WORDS[_awIdx % ACTION_WORDS.length];
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.rotate(rand(-0.15, 0.15));
  ctx.scale(scale, scale);

  // Schatten / Outline
  ctx.font       = `900 64px Bangers, Impact, Arial Black, sans-serif`;
  ctx.textAlign  = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth  = 8;
  ctx.strokeStyle = C.ink;
  ctx.strokeText(word, 0, 0);
  ctx.fillStyle  = color;
  ctx.fillText(word, 0, 0);
  ctx.restore();
}

/* ── Energie-Aura (konzentrische Ringe) ──────────────── */
function drawAura(ctx, cx, cy, radius, bass, color) {
  ctx.save();
  for (let i = 3; i >= 0; i--) {
    const r     = radius * (1 + i * 0.22) * (1 + bass * 0.3);
    const alpha = (0.25 - i * 0.05) * (0.4 + bass * 0.6);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth   = 3 - i * 0.5;
    ctx.globalAlpha = alpha;
    ctx.stroke();
  }
  ctx.restore();
}

/* ── Waveform-Linie ───────────────────────────────────── */
function drawWaveform(ctx, x, y, w, h, waveData, color, alpha) {
  if (!waveData) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth   = 2;
  ctx.beginPath();
  const step = w / waveData.length;
  for (let i = 0; i < waveData.length; i++) {
    const v  = (waveData[i] / 128) - 1;
    const px = x + i * step;
    const py = y + h * 0.5 + v * h * 0.45;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

/* ── Manga-Charakter (stilisierte Silhouette) ─────────── */
function drawCharacter(ctx, cx, cy, scale, pose, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle   = color;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth   = 3 / scale;

  // Kopf
  ctx.beginPath();
  ctx.ellipse(0, -110, 28, 32, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  // Haar-Zacken (Manga-typisch)
  const spikes = pose === 'attack' ? 8 : 6;
  ctx.fillStyle = C.ink;
  for (let i = 0; i < spikes; i++) {
    const a = -Math.PI * 0.9 + (i / spikes) * Math.PI * 1.1;
    const r0 = 26, r1 = 46;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - 0.2) * r0, -110 + Math.sin(a - 0.2) * r0);
    ctx.lineTo(Math.cos(a)        * r1, -110 + Math.sin(a)        * r1);
    ctx.lineTo(Math.cos(a + 0.2) * r0, -110 + Math.sin(a + 0.2) * r0);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle   = color;

  // Torso
  ctx.beginPath();
  ctx.roundRect(-20, -78, 40, 60, 4);
  ctx.fill(); ctx.stroke();

  if (pose === 'attack') {
    // Rechter Arm ausgestreckt (Angriff)
    ctx.beginPath();
    ctx.moveTo(20, -70);
    ctx.lineTo(80, -50);
    ctx.lineTo(70, -30);
    ctx.lineTo(10, -50);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Linker Arm zurückgezogen
    ctx.beginPath();
    ctx.moveTo(-20, -70);
    ctx.lineTo(-50, -55);
    ctx.lineTo(-44, -38);
    ctx.lineTo(-14, -52);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Beine (Ausfallschritt)
    ctx.beginPath(); ctx.roundRect(-18, -18, 18, 55, 3); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(2,   -18, 18, 40, 3); ctx.fill(); ctx.stroke();
    // Faust
    ctx.beginPath();
    ctx.arc(83, -42, 14, 0, Math.PI * 2);
    ctx.fillStyle = C.yellow; ctx.fill(); ctx.stroke();

  } else if (pose === 'powerup') {
    // Arme ausgebreitet (Power-Up)
    ctx.beginPath();
    ctx.moveTo(-20, -65); ctx.lineTo(-75, -40); ctx.lineTo(-68, -20); ctx.lineTo(-12, -46);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(20, -65); ctx.lineTo(75, -40); ctx.lineTo(68, -20); ctx.lineTo(12, -46);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Beine breit
    ctx.beginPath(); ctx.roundRect(-22, -18, 18, 55, 3); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(4,   -18, 18, 55, 3); ctx.fill(); ctx.stroke();

  } else {
    // Neutral / Stand
    ctx.beginPath();
    ctx.moveTo(-20, -65); ctx.lineTo(-48, -30); ctx.lineTo(-40, -12); ctx.lineTo(-12, -48);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(20, -65); ctx.lineTo(48, -30); ctx.lineTo(40, -12); ctx.lineTo(12, -48);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(-18, -18, 16, 55, 3); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(2,   -18, 16, 55, 3); ctx.fill(); ctx.stroke();
  }

  // Augen (Manga-Stil: groß + glänzend)
  ctx.fillStyle = C.white;
  ctx.beginPath(); ctx.ellipse(-10, -114, 9, 11, -0.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse( 10, -114, 9, 11,  0.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = C.ink;
  ctx.beginPath(); ctx.arc(-10, -113, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc( 10, -113, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = C.white;
  ctx.beginPath(); ctx.arc(-8, -116, 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc( 12, -116, 2, 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}

/* ── Sprechblase ──────────────────────────────────────── */
const SPEECH = ['...', '!!', '!?', 'NANI?!', 'SUGOI!', '何?!', 'やめて！'];
let _spIdx = 0;
function drawSpeechBubble(ctx, x, y, text, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font        = `bold 22px Bangers, Impact, sans-serif`;
  ctx.textAlign   = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(text).width;
  const pw = tw + 28, ph = 38;

  // Bubble body
  ctx.fillStyle   = C.white;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth   = 3;
  ctx.beginPath();
  ctx.roundRect(x - pw / 2, y - ph / 2, pw, ph, 8);
  ctx.fill(); ctx.stroke();

  // Tail
  ctx.beginPath();
  ctx.moveTo(x - 8, y + ph / 2);
  ctx.lineTo(x + 8, y + ph / 2);
  ctx.lineTo(x,     y + ph / 2 + 18);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  ctx.fillStyle = C.ink;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/* ════════════════════════════════════════════════════════
   ComicRenderer – verwaltet Szenen und Panels
   ════════════════════════════════════════════════════════ */
class ComicRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx    = canvas.getContext('2d');

    // Zustand
    this.scene          = 0;           // aktuelle Szene (0–4)
    this.sceneTimer     = 0;
    this.sceneDuration  = 4.0;         // Sekunden pro Szene
    this.beatFlash      = 0;           // 0–1 Abklingwert
    this.actionAlpha    = 0;
    this.actionScale    = 0;
    this.actionColor    = C.red;
    this.speechAlpha    = 0;
    this.speechText     = '!!';
    this.auraRadius     = 0;
    this.lineAngle      = 0;           // rotierende Speedlines
    this.charPose       = 'neutral';
    this.charShake      = 0;
    this.lastBeatTime   = 0;

    // Panel-Layout-Varianten
    this.layouts = [
      this._layout2x2.bind(this),
      this._layoutSplit.bind(this),
      this._layoutFocus.bind(this),
      this._layout3row.bind(this),
      this._layoutDiag.bind(this),
    ];
    this.currentLayout = 0;
  }

  resize(w, h) {
    this.canvas.width  = w;
    this.canvas.height = h;
  }

  /* ── Haupt-Draw (pro Frame) ────────────────────────── */
  draw(analysis, dt, songTime) {
    const { canvas: cv, ctx } = this;
    const W = cv.width, H = cv.height;

    // Szenen-Rotation
    this.sceneTimer += dt;
    if (this.sceneTimer >= this.sceneDuration) {
      this.sceneTimer  = 0;
      this.scene       = (this.scene + 1) % 5;
      this.currentLayout = (this.currentLayout + 1) % this.layouts.length;
    }

    // Beat-Reaktion
    if (analysis.beat) {
      this.beatFlash    = 1.0;
      this.actionAlpha  = 1.0;
      this.actionScale  = 1.3;
      this.actionColor  = [C.red, C.yellow, C.blue][randInt(0, 2)];
      this.speechAlpha  = 1.0;
      this.speechText   = SPEECH[_spIdx++ % SPEECH.length];
      _awIdx++;
      this.charPose     = ['attack', 'powerup', 'neutral'][randInt(0, 2)];
      this.charShake    = 6;
      this.auraRadius   = 80 + analysis.bass * 60;
    }

    // Abklingen
    this.beatFlash   = Math.max(0, this.beatFlash   - dt * 4);
    this.actionAlpha = Math.max(0, this.actionAlpha - dt * 1.8);
    this.actionScale = Math.max(1, this.actionScale - dt * 2);
    this.speechAlpha = Math.max(0, this.speechAlpha - dt * 1.2);
    this.charShake   = Math.max(0, this.charShake   - dt * 14);
    this.auraRadius  = lerp(this.auraRadius, 60, dt * 3);
    this.lineAngle  += dt * (0.3 + analysis.bass * 1.2);

    // Hintergrund
    ctx.fillStyle = C.ink;
    ctx.fillRect(0, 0, W, H);

    // Panel-Layout zeichnen
    this.layouts[this.currentLayout](ctx, W, H, analysis);

    // Globaler Beat-Flash (überlagert alles)
    drawImpactFlash(ctx, W, H, this.beatFlash);
  }

  /* ── Panel-Layouts ─────────────────────────────────── */
  _layout2x2(ctx, W, H, an) {
    const gap = 6;
    const hw  = (W - gap * 3) / 2;
    const hh  = (H - gap * 3) / 2;

    this._drawPanel(ctx, gap,          gap,          hw, hh, an, 0);
    this._drawPanel(ctx, gap * 2 + hw, gap,          hw, hh, an, 1);
    this._drawPanel(ctx, gap,          gap * 2 + hh, hw, hh, an, 2);
    this._drawPanel(ctx, gap * 2 + hw, gap * 2 + hh, hw, hh, an, 3);
  }

  _layoutSplit(ctx, W, H, an) {
    const gap = 6;
    const lw  = W * 0.62;
    const rw  = W - lw - gap * 3;
    this._drawPanel(ctx, gap,           gap, lw, H - gap * 2, an, 0);
    this._drawPanel(ctx, lw + gap * 2,  gap, rw, H - gap * 2, an, 1);
  }

  _layoutFocus(ctx, W, H, an) {
    const gap = 6;
    const th  = H * 0.2;
    const mh  = H - th * 2 - gap * 4;
    this._drawPanel(ctx, gap, gap,                W - gap * 2, th,  an, 0);
    this._drawPanel(ctx, gap, gap * 2 + th,       W - gap * 2, mh,  an, 1);
    this._drawPanel(ctx, gap, gap * 3 + th + mh,  W - gap * 2, th,  an, 2);
  }

  _layout3row(ctx, W, H, an) {
    const gap = 6;
    const rh  = (H - gap * 4) / 3;
    const w1  = W * 0.55 - gap * 1.5;
    const w2  = W - w1   - gap * 3;
    this._drawPanel(ctx, gap,          gap,           w1, rh,       an, 0);
    this._drawPanel(ctx, w1 + gap * 2, gap,           w2, rh,       an, 1);
    this._drawPanel(ctx, gap,          gap * 2 + rh,  W - gap * 2, rh, an, 2);
    this._drawPanel(ctx, gap,          gap * 3 + rh * 2, W - gap * 2, rh, an, 3);
  }

  _layoutDiag(ctx, W, H, an) {
    const gap = 6;
    // Zwei diagonale Hälften (Clip-Pfade)
    const panels = [
      { x: gap, y: gap, w: W * 0.6, h: H - gap * 2 },
      { x: W * 0.42, y: gap, w: W * 0.58 - gap, h: H - gap * 2 },
    ];
    panels.forEach((p, i) => this._drawPanel(ctx, p.x, p.y, p.w, p.h, an, i));
  }

  /* ── Einzelner Panel-Inhalt ────────────────────────── */
  _drawPanel(ctx, x, y, w, h, an, idx) {
    const cx = x + w / 2, cy = y + h / 2;
    const scene = (this.scene + idx) % 5;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    switch (scene) {
      case 0: this._sceneAction(ctx, x, y, w, h, cx, cy, an);    break;
      case 1: this._sceneCloseup(ctx, x, y, w, h, cx, cy, an);   break;
      case 2: this._scenePowerup(ctx, x, y, w, h, cx, cy, an);   break;
      case 3: this._sceneOnomato(ctx, x, y, w, h, cx, cy, an);   break;
      case 4: this._sceneWave(ctx, x, y, w, h, cx, cy, an);      break;
    }

    drawPanelBorder(ctx, x, y, w, h, 4, C.ink);
    ctx.restore();
  }

  /* ── Szene 0: Action (Speedlines + Angriff) ─────────── */
  _sceneAction(ctx, x, y, w, h, cx, cy, an) {
    // Hintergrund Halftone
    ctx.fillStyle = C.paper;
    ctx.fillRect(x, y, w, h);
    drawHalftone(ctx, x, y, w, h, 14, 3, C.gray, 0.5);

    // Speed Lines
    const lineCount = Math.floor(24 + an.bass * 20);
    drawSpeedLines(ctx, cx, cy, lineCount,
      Math.min(w, h) * 0.1,
      Math.max(w, h) * 0.85,
      C.ink, 0.7 + an.bass * 0.3);

    // Charakter
    const sx = this.charShake > 0 ? rand(-this.charShake, this.charShake) : 0;
    const sy = this.charShake > 0 ? rand(-this.charShake, this.charShake) : 0;
    const cs = Math.min(w, h) / 280;
    drawCharacter(ctx, cx + sx, cy + 30 * cs + sy, cs, this.charPose, C.white);

    // Aura
    drawAura(ctx, cx + sx, cy + 30 * cs + sy, this.auraRadius * cs * 0.7, an.bass, C.yellow);

    // Action-Wort bei Beat
    if (this.actionAlpha > 0) {
      drawActionWord(ctx, cx, cy - h * 0.28, this.actionScale * Math.min(w, h) / 350,
        this.actionAlpha, this.actionColor);
    }
  }

  /* ── Szene 1: Closeup (Gesicht + Emotion) ────────────── */
  _sceneCloseup(ctx, x, y, w, h, cx, cy, an) {
    ctx.fillStyle = C.ink;
    ctx.fillRect(x, y, w, h);

    // Radiale Füllung
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.7);
    grad.addColorStop(0, `rgba(247,201,72,${0.12 + an.bass * 0.18})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    // Rotierende Speed Lines (langsam)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.lineAngle * 0.4);
    ctx.translate(-cx, -cy);
    drawSpeedLines(ctx, cx, cy, 32, 0, Math.max(w, h), C.paper, 0.06);
    ctx.restore();

    // Großes Gesicht (nur Kopf, stark skaliert)
    const hs = Math.min(w, h) / 180;
    ctx.save();
    ctx.translate(cx, cy + 15 * hs);
    ctx.scale(hs * 1.6, hs * 1.6);

    // Kopf groß
    ctx.fillStyle   = C.white;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth   = 3 / hs;
    ctx.beginPath();
    ctx.ellipse(0, 0, 38, 44, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Haarzacken
    ctx.fillStyle = C.ink;
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * 0.95 + (i / 7) * Math.PI * 1.15;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.22) * 36, Math.sin(a - 0.22) * 36);
      ctx.lineTo(Math.cos(a)         * 60, Math.sin(a)         * 60);
      ctx.lineTo(Math.cos(a + 0.22) * 36, Math.sin(a + 0.22) * 36);
      ctx.closePath(); ctx.fill();
    }

    // Ausdrucksstarke Augen
    const eyeW = 16 + an.mid * 4;
    ctx.fillStyle = C.white;
    ctx.beginPath(); ctx.ellipse(-14, -4, eyeW * 0.6, eyeW * 0.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse( 14, -4, eyeW * 0.6, eyeW * 0.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = C.ink;
    ctx.beginPath(); ctx.arc(-14, -4, eyeW * 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc( 14, -4, eyeW * 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.white;
    ctx.beginPath(); ctx.arc(-10, -8, eyeW * 0.14, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc( 18, -8, eyeW * 0.14, 0, Math.PI * 2); ctx.fill();

    // Mund
    ctx.strokeStyle = C.ink;
    ctx.lineWidth   = 2.5 / hs;
    ctx.beginPath();
    if (an.bass > 0.55) {
      ctx.arc(0, 16, 12, 0.1, Math.PI - 0.1); // Schrei
    } else {
      ctx.moveTo(-10, 18); ctx.lineTo(10, 18); // Neutral
    }
    ctx.stroke();
    ctx.restore();

    // Sprechblase
    if (this.speechAlpha > 0.1) {
      drawSpeechBubble(ctx, cx + w * 0.28, cy - h * 0.3, this.speechText, this.speechAlpha);
    }
  }

  /* ── Szene 2: Power-Up (Energiestrahlen) ─────────────── */
  _scenePowerup(ctx, x, y, w, h, cx, cy, an) {
    ctx.fillStyle = C.ink;
    ctx.fillRect(x, y, w, h);

    // Mehrfarbige Aura-Ringe
    const t = this.sceneTimer;
    const radii = [0.28, 0.42, 0.55].map(r => Math.min(w, h) * r * (1 + an.bass * 0.25));
    const cols  = [C.yellow, C.red, C.blue];
    radii.forEach((r, i) => {
      ctx.save();
      ctx.globalAlpha = 0.25 + an.bass * 0.45 + Math.sin(t * 3 + i) * 0.1;
      ctx.strokeStyle = cols[i];
      ctx.lineWidth   = 4 + an.bass * 6;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    // Pulsierender Kern
    ctx.save();
    const coreR = 28 + an.volume * 40;
    const grad  = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR * 2.2);
    grad.addColorStop(0, C.yellow);
    grad.addColorStop(0.5, C.red);
    grad.addColorStop(1, 'transparent');
    ctx.globalAlpha = 0.6 + an.bass * 0.4;
    ctx.fillStyle   = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, coreR * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Rotierende Speedlines
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.lineAngle);
    ctx.translate(-cx, -cy);
    drawSpeedLines(ctx, cx, cy, 36,
      Math.min(w, h) * (0.3 + an.bass * 0.1),
      Math.max(w, h),
      C.yellow, 0.5 + an.bass * 0.4);
    ctx.restore();

    // Power-Up Charakter in der Mitte
    const cs = Math.min(w, h) / 340;
    drawCharacter(ctx, cx, cy + 28 * cs, cs, 'powerup', C.white);

    // Schriftzug
    if (an.bass > 0.5) {
      ctx.save();
      ctx.globalAlpha  = 0.8 + an.bass * 0.2;
      ctx.font         = `900 ${Math.floor(28 + an.bass * 18)}px Bangers, Impact, sans-serif`;
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle    = C.yellow;
      ctx.strokeStyle  = C.ink;
      ctx.lineWidth    = 5;
      ctx.strokeText('POWER UP!!!', cx, y + h * 0.12);
      ctx.fillText  ('POWER UP!!!', cx, y + h * 0.12);
      ctx.restore();
    }
  }

  /* ── Szene 3: Onomatopoeia (Text-Panel) ──────────────── */
  _sceneOnomato(ctx, x, y, w, h, cx, cy, an) {
    ctx.fillStyle = C.paper;
    ctx.fillRect(x, y, w, h);
    drawHalftone(ctx, x, y, w, h, 10, 2.5, C.gray, 0.45);

    // Großes Action-Wort
    const word  = ACTION_WORDS[(_awIdx) % ACTION_WORDS.length];
    const fs    = Math.min(w * 0.45, h * 0.35, 120);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rand(-0.1, 0.1) * (an.beat ? 1 : 0.3));

    ctx.font         = `900 ${fs}px Bangers, Impact, sans-serif`;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth    = fs * 0.12;
    ctx.strokeStyle  = C.ink;
    ctx.strokeText(word, 0, 0);
    ctx.fillStyle    = an.beat ? C.red : C.yellow;
    ctx.fillText(word, 0, 0);
    ctx.restore();

    // Pulsierender Rahmen
    const pulse = 0.5 + an.bass * 0.5;
    ctx.save();
    ctx.strokeStyle = C.red;
    ctx.lineWidth   = 8 + an.bass * 10;
    ctx.globalAlpha = pulse;
    ctx.strokeRect(x + 8, y + 8, w - 16, h - 16);
    ctx.restore();
  }

  /* ── Szene 4: Waveform / Spektrum ────────────────────── */
  _sceneWave(ctx, x, y, w, h, cx, cy, an) {
    ctx.fillStyle = C.ink;
    ctx.fillRect(x, y, w, h);

    // Spektrum-Balken (Equalizer-Stil)
    if (an.spectrum) {
      const bars  = Math.min(64, an.spectrum.length);
      const barW  = w / bars;
      for (let i = 0; i < bars; i++) {
        const val   = an.spectrum[i * Math.floor(an.spectrum.length / bars)] / 255;
        const bh    = val * h * 0.82;
        const bx    = x + i * barW;
        const by    = y + h - bh;
        const hue   = 220 + val * 140;          // Blau → Rot
        ctx.fillStyle   = `hsl(${hue}, 90%, ${40 + val * 30}%)`;
        ctx.fillRect(bx + 1, by, barW - 2, bh);

        // Peak-Marker
        ctx.fillStyle   = C.white;
        ctx.fillRect(bx + 1, by - 3, barW - 2, 2);
      }
    }

    // Waveform überlagert
    drawWaveform(ctx, x, y, w, h, an.waveform, C.white, 0.6 + an.volume * 0.4);

    // Frequenz-Label
    ctx.save();
    ctx.font      = '700 13px Bangers, sans-serif';
    ctx.fillStyle = C.yellow;
    ctx.globalAlpha = 0.55;
    ctx.textAlign = 'left';
    ctx.fillText('BASS', x + 6, y + 14);
    ctx.textAlign = 'right';
    ctx.fillText('TREBLE', x + w - 6, y + 14);
    ctx.restore();
  }
}
