import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { CONFIG } from '../config.js';

const MP_VERSION = '1.3.0';
const LOCAL_WASM = '/mediapipe/wasm';
const CDN_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`;
const LOCAL_MODEL = '/models/hand_landmarker.task';
const REMOTE_MODEL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task';

async function exists(url) {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    const type = res.headers.get('content-type') || '';
    // Vite responde index.html (200) para rutas inexistentes: lo descartamos.
    return res.ok && !type.includes('text/html');
  } catch {
    return false;
  }
}

export class HandTracker {
  constructor() {
    this.landmarker = null;
    this.lastVideoTime = -1;
    this.delegate = null;
  }

  async init(onStatus = () => {}) {
    onStatus('Cargando motor de visión…');
    const wasmPath = (await exists(`${LOCAL_WASM}/vision_wasm_internal.wasm`)) ? LOCAL_WASM : CDN_WASM;
    const fileset = await FilesetResolver.forVisionTasks(wasmPath);
    const modelPath = (await exists(LOCAL_MODEL)) ? LOCAL_MODEL : REMOTE_MODEL;

    const t = CONFIG.tracking;
    const make = (delegate) =>
      HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: modelPath, delegate },
        runningMode: 'VIDEO',
        numHands: t.numHands,
        minHandDetectionConfidence: t.minDetection,
        minHandPresenceConfidence: t.minPresence,
        minTrackingConfidence: t.minTracking,
      });

    onStatus('Cargando modelo de manos…');
    try {
      this.landmarker = await make('GPU');
      this.delegate = 'GPU';
    } catch (err) {
      console.warn('GPU no disponible, usando CPU', err);
      this.landmarker = await make('CPU');
      this.delegate = 'CPU';
    }
  }

  /** Devuelve el resultado solo cuando hay un fotograma nuevo; si no, null. */
  detect(video, nowMs) {
    if (!this.landmarker || video.readyState < 2) return null;
    if (video.currentTime === this.lastVideoTime) return null;
    this.lastVideoTime = video.currentTime;
    return this.landmarker.detectForVideo(video, nowMs);
  }
}
