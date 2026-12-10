// Copia el runtime WASM de MediaPipe a /public y descarga el modelo de manos.
// Así la app funciona sin depender de CDNs en tiempo de ejecución.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const wasmSrc = join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const wasmDst = join(root, 'public', 'mediapipe', 'wasm');
const modelDir = join(root, 'public', 'models');
const modelPath = join(modelDir, 'hand_landmarker.task');
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task';

if (existsSync(wasmSrc)) {
  mkdirSync(wasmDst, { recursive: true });
  cpSync(wasmSrc, wasmDst, { recursive: true });
  console.log('✔ WASM de MediaPipe copiado a public/mediapipe/wasm');
} else {
  console.warn('⚠ No se encontró el WASM de MediaPipe (se usará el CDN).');
}

if (!existsSync(modelPath)) {
  try {
    mkdirSync(modelDir, { recursive: true });
    const res = await fetch(MODEL_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    writeFileSync(modelPath, Buffer.from(await res.arrayBuffer()));
    console.log('✔ Modelo descargado en public/models/hand_landmarker.task');
  } catch (err) {
    console.warn(`⚠ No se pudo descargar el modelo (${err.message}). Se cargará desde Google al abrir la app.`);
  }
} else {
  console.log('✔ Modelo ya presente');
}
