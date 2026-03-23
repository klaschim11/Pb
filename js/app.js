/* ════════════════════════════════════════════════════════
   app.js – Haupt-Controller (Event Handler + Render Loop)
   ════════════════════════════════════════════════════════ */

'use strict';

/* ── DOM-Elemente ────────────────────────────────────── */
const $dropzone    = document.getElementById('dropzone');
const $player      = document.getElementById('player');
const $audioFile   = document.getElementById('audioFile');
const $canvas      = document.getElementById('comicCanvas');
const $btnPlay     = document.getElementById('btnPlay');
const $progressWrap= document.getElementById('progressWrap');
const $progressFill= document.getElementById('progressFill');
const $progressKnob= document.getElementById('progressKnob');
const $timeDisplay = document.getElementById('timeDisplay');
const $songTitle   = document.getElementById('songTitle');
const $btnFull     = document.getElementById('btnFullscreen');

/* ── Module ──────────────────────────────────────────── */
const engine   = new AudioEngine();
let   renderer = null;

/* ── Zeitformat ──────────────────────────────────────── */
function fmt(s) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60).toString().padStart(2, '0');
  return `${m}:${sec}`;
}

/* ── Audio laden ─────────────────────────────────────── */
async function loadAudio(file) {
  const arrBuf = await file.arrayBuffer();
  await engine.load(arrBuf, file.name);

  // Titel anzeigen (Dateiname ohne Extension)
  $songTitle.textContent = '♪ ' + file.name.replace(/\.[^/.]+$/, '');

  // Dropzone ausblenden, Player einblenden
  $dropzone.classList.add('fade-out');
  setTimeout(() => $dropzone.style.display = 'none', 450);
  $player.classList.remove('hidden');

  // Canvas-Größe initialisieren
  resizeCanvas();
  engine.play();
  updatePlayBtn();
}

/* ── Canvas Resize ───────────────────────────────────── */
function resizeCanvas() {
  if (!renderer) return;
  renderer.resize($canvas.clientWidth, $canvas.clientHeight);
}

/* ── Play/Pause Button ───────────────────────────────── */
function updatePlayBtn() {
  $btnPlay.textContent = engine.isPlaying ? '⏸' : '▶';
}

/* ── Progress Bar aktualisieren ─────────────────────── */
function updateProgress() {
  if (!engine.duration) return;
  const ratio = Math.min(1, engine.currentTime / engine.duration);
  $progressFill.style.width      = `${ratio * 100}%`;
  $progressKnob.style.left       = `${ratio * 100}%`;
  $timeDisplay.textContent       = `${fmt(engine.currentTime)} / ${fmt(engine.duration)}`;
}

/* ── Progress-Bar Klick / Drag ───────────────────────── */
function progressHit(e) {
  const rect  = $progressWrap.getBoundingClientRect();
  const ratio = clamp((e.clientX - rect.left) / rect.width, 0, 1);
  engine.seek(ratio);
  updateProgress();
}
let _progDrag = false;
$progressWrap.addEventListener('mousedown',  e => { _progDrag = true; progressHit(e); });
$progressWrap.addEventListener('touchstart', e => { _progDrag = true; progressHit(e.touches[0]); }, { passive: true });
document.addEventListener('mousemove',  e => { if (_progDrag) progressHit(e); });
document.addEventListener('touchmove',  e => { if (_progDrag) progressHit(e.touches[0]); }, { passive: true });
document.addEventListener('mouseup',    () => _progDrag = false);
document.addEventListener('touchend',   () => _progDrag = false);

/* ── Vollbild ────────────────────────────────────────── */
$btnFull.addEventListener('click', () => {
  if (!document.fullscreenElement) {
    $player.requestFullscreen().catch(() => {});
  } else {
    document.exitFullscreen().catch(() => {});
  }
});
document.addEventListener('fullscreenchange', () => {
  $btnFull.textContent = document.fullscreenElement ? '✕' : '⛶';
  resizeCanvas();
});

/* ── Tastatur-Shortcuts ──────────────────────────────── */
document.addEventListener('keydown', e => {
  if (e.code === 'Space') { e.preventDefault(); engine.toggle(); updatePlayBtn(); }
  if (e.code === 'ArrowRight') { engine.seek(Math.min(1, (engine.currentTime + 5) / engine.duration)); }
  if (e.code === 'ArrowLeft')  { engine.seek(Math.max(0, (engine.currentTime - 5) / engine.duration)); }
  if (e.code === 'KeyF')       { $btnFull.click(); }
});

/* ── Resize ──────────────────────────────────────────── */
window.addEventListener('resize', resizeCanvas);

/* ── Render Loop ─────────────────────────────────────── */
let _lastTime = 0;
function frame(ts) {
  const dt = Math.min((ts - _lastTime) / 1000, 0.1);
  _lastTime = ts;

  if (renderer && $player && !$player.classList.contains('hidden')) {
    engine.update();
    renderer.draw(engine.analysis, dt, engine.currentTime);
    updateProgress();
  }

  requestAnimationFrame(frame);
}

/* ── Drop Zone Events ────────────────────────────────── */
$dropzone.addEventListener('dragover', e => {
  e.preventDefault();
  $dropzone.classList.add('drag-over');
});
$dropzone.addEventListener('dragleave', () => {
  $dropzone.classList.remove('drag-over');
});
$dropzone.addEventListener('drop', e => {
  e.preventDefault();
  $dropzone.classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file && file.type.startsWith('audio/')) loadAudio(file);
});

/* ── File Input ──────────────────────────────────────── */
$audioFile.addEventListener('change', e => {
  const file = e.target.files[0];
  if (file) loadAudio(file);
});

/* ── Play/Pause Button ───────────────────────────────── */
$btnPlay.addEventListener('click', () => {
  engine.toggle();
  updatePlayBtn();
});

/* ── Start ───────────────────────────────────────────── */
renderer = new ComicRenderer($canvas);

// initiale Größe setzen (Dropzone noch sichtbar, daher Fallback)
$canvas.width  = window.innerWidth;
$canvas.height = window.innerHeight;

requestAnimationFrame(ts => { _lastTime = ts; requestAnimationFrame(frame); });
