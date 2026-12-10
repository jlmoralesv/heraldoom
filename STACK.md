# HERALDOOM — Stack técnico

Simulador de hechicería verde controlado con las manos frente a la cámara web.
Todo corre en el navegador, en tiempo real (30–60 FPS), sin servidor de IA.

## Capas

| Capa | Tecnología | Por qué |
|---|---|---|
| Build / servidor dev | **Vite 8** | Arranque instantáneo, sirve en `localhost` (la cámara solo funciona en `localhost` o HTTPS). |
| Lenguaje | **JavaScript ES Modules** | Sin paso de compilación extra; fácil de modificar. |
| Cámara | **getUserMedia** (Web API) | Acceso nativo a la webcam, 1280×720 espejado. |
| Visión / manos | **@mediapipe/tasks-vision — HandLandmarker** | 21 puntos 3D por mano, 2 manos, corre en GPU (WebGL) dentro del navegador. Da coordenadas de imagen *y* coordenadas 3D en metros (`worldLandmarks`). |
| Suavizado | **Filtro One Euro** (propio) | Elimina el temblor de los puntos sin añadir retraso perceptible. |
| Gestos | Clasificador propio por **ángulos de flexión 3D** de cada dedo + histéresis | No necesita entrenar nada; funciona con la mano en cualquier rotación. |
| Render | **Canvas 2D** con mezcla aditiva (`lighter`) | Sobra para partículas, rayos y glifos; capas pre-renderizadas para rendimiento. |
| Perspectiva | Transformación afín desde el **plano 3D de la palma** | El círculo rúnico se inclina y se achata como si estuviera pegado a la palma. |
| Post-proceso | **Bloom** a media resolución (blur + suma aditiva) | El brillo verde característico. |
| Audio | **Web Audio API** (sintetizado, sin archivos) | Zumbido de energía, chasquidos eléctricos, explosión. |

## Flujo por fotograma

```
cámara → HandLandmarker (GPU) → One Euro → geometría de palma + gesto
       → controlador de poderes (niveles 0..1 por efecto)
       → efectos en canvas FX → bloom → composición sobre el video
```

## Estructura

```
doom/
├─ index.html
├─ package.json / vite.config.js
├─ scripts/          setup: copia el WASM de MediaPipe y descarga el modelo
├─ public/           (generado) mediapipe/wasm + models/hand_landmarker.task
└─ src/
   ├─ main.js                 arranque y bucle principal
   ├─ config.js               todos los parámetros ajustables
   ├─ tracking/
   │  ├─ handTracker.js       MediaPipe (GPU con respaldo a CPU)
   │  ├─ oneEuro.js           filtro de suavizado
   │  └─ hand.js              estado por mano: puntos, plano de palma, gesto
   ├─ gestures/classify.js    ABIERTA / GARRA / PUÑO a partir de ángulos
   ├─ fx/
   │  ├─ runes.js             alfabeto rúnico vectorial (Elder Futhark)
   │  ├─ runeCircle.js        círculo arcano por capas que giran
   │  ├─ lightning.js         rayos por desplazamiento de punto medio
   │  ├─ particles.js         llamas, brasas, chispas, ondas de choque
   │  ├─ orb.js               esfera de energía
   │  └─ powers.js            decide qué poder se ve en cada mano
   ├─ render/compositor.js    video espejado, tinte, bloom
   ├─ audio/sfx.js            sonido sintetizado
   └─ ui/hud.js               interfaz y leyenda de gestos
```

## Gestos → poderes

| Gesto | Poder |
|---|---|
| ✋ Palma abierta (una o dos manos) | **Círculo rúnico** sobre la palma, con rayos desde los dedos |
| 🤏 Garra (dedos medio cerrados) | **Orbe de energía** flotando frente a la palma |
| 🙌 Dos manos cerca, enfrentadas | **Orbe mayor** entre las manos con rayos a los 10 dedos |
| ✊ Puño | **Fuego verde** que se va cargando |
| ✊→✋ Abrir el puño tras cargar | **Explosión arcana** (onda de choque + círculo expansivo) |
