import { CONFIG } from './config.js';
import { HandTracker } from './tracking/handTracker.js';
import { Hand } from './tracking/hand.js';
import { RuneCircle } from './fx/runeCircle.js';
import { Particles } from './fx/particles.js';
import { Powers } from './fx/powers.js';
import { Compositor } from './render/compositor.js';
import { Sfx } from './audio/sfx.js';
import { Hud, drawSkeleton } from './ui/hud.js';

const video = document.getElementById('video');
const canvas = document.getElementById('stage');
const overlay = document.getElementById('overlay');
const overlayMsg = document.getElementById('overlay-msg');
const startBtn = document.getElementById('btn-start');

const hud = new Hud();
const sfx = new Sfx();
const compositor = new Compositor(canvas);
const tracker = new HandTracker();
const circle = new RuneCircle();
const particles = new Particles();
const powers = new Powers(particles, circle, sfx);
const hands = new Map(); // key → Hand
let debug = false;

hud.toggle('btn-sound', 's', true, (v) => sfx.setEnabled(v));
hud.toggle('btn-tint', 't', true, (v) => (compositor.tint = v));
hud.toggle('btn-debug', 'd', false, (v) => (debug = v));
window.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'b') compositor.bloomOn = !compositor.bloomOn;
});

async function startCamera() {
  const c = CONFIG.camera;
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: 'user', width: { ideal: c.width }, height: { ideal: c.height }, frameRate: { ideal: c.fps } },
  });
  video.srcObject = stream;
  await video.play();
  await new Promise((r) => (video.videoWidth ? r() : video.addEventListener('loadedmetadata', r, { once: true })));
}

/** Asigna cada detección a una mano estable usando la lateralidad (y la otra si se repite). */
function assign(result, now, dt) {
  const seen = new Set();
  const list = result.handedness ?? result.handednesses ?? [];
  result.landmarks.forEach((lm, i) => {
    let key = list[i]?.[0]?.categoryName ?? `H${i}`;
    if (seen.has(key)) key = key === 'Left' ? 'Right' : 'Left';
    seen.add(key);
    let hand = hands.get(key);
    if (!hand) hands.set(key, (hand = new Hand(key)));
    hand.update(lm, result.worldLandmarks[i], dt, now, compositor.toScreen);
  });
  for (const [key, hand] of hands) if (!seen.has(key)) hand.markLost();
}

let last = performance.now();
let trackDt = 0;
let lastTrack = performance.now();

function loop() {
  const now = performance.now();
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;

  compositor.resize(video.videoWidth, video.videoHeight);

  const result = tracker.detect(video, now);
  if (result) {
    trackDt = Math.min(0.1, (now - lastTrack) / 1000);
    lastTrack = now;
    assign(result, now, trackDt);
  }

  const list = [...hands.values()].filter((h) => h.size > 0);
  const nPresent = list.filter((h) => h.present).length;
  hud.status(nPresent ? `${nPresent} mano${nPresent > 1 ? 's' : ''} · ${tracker.delegate}` : 'Muestra tus manos a la cámara');

  compositor.drawVideo(video, powers.shake);
  const fx = compositor.beginFx();
  const active = powers.run(fx, list, dt, t);
  compositor.composite(powers.flash);
  if (debug) for (const h of list) drawSkeleton(compositor.ctx, h);

  hud.setActive(active);
  hud.tick(dt);
  requestAnimationFrame(loop);
}

startBtn.addEventListener('click', async () => {
  startBtn.disabled = true;
  sfx.init();
  sfx.resume();
  try {
    overlayMsg.textContent = 'Pidiendo acceso a la cámara…';
    await startCamera();
    await tracker.init((s) => (overlayMsg.textContent = s));
    overlay.classList.add('hidden');
    hud.status('Listo');
    requestAnimationFrame(loop);
  } catch (err) {
    console.error(err);
    startBtn.disabled = false;
    overlayMsg.classList.add('error');
    overlayMsg.textContent =
      err?.name === 'NotAllowedError'
        ? 'Permiso de cámara denegado. Habilítalo en el candado de la barra de direcciones y vuelve a intentar.'
        : err?.name === 'NotFoundError'
          ? 'No se encontró ninguna cámara conectada.'
          : `Error: ${err?.message || err}`;
  }
});
