<div align="center">

# ⚡ HERALDOOM

Ponte frente a la cámara, haz un gesto y tu mano se llena de poder: círculos de runas que
se pegan a la palma, orbes de energía, fuego verde cargado de rayos y explosiones arcanas.
Todo en tiempo real, en el navegador, sin servidores.

`JavaScript` · `Vite` · `MediaPipe` · `Canvas 2D` · `Web Audio`

</div>

---

## 📖 Descripción

HERALDOOM es un proyecto fan inspirado en la hechicería verde de Doctor Doom. La webcam detecta
21 puntos 3D de cada mano (hasta dos manos), un clasificador reconoce el gesto y el motor de
efectos dibuja el poder correspondiente justo donde está tu mano. Los efectos siguen la
orientación de la palma: si la inclinas, el círculo de runas se inclina con ella.

Todo corre en tu equipo: el modelo de visión usa la GPU del navegador y ninguna imagen de la
cámara sale de tu computadora.

> Proyecto fan sin fines comerciales. No incluye material oficial de Marvel: runas, efectos y
> sonidos son originales o de bancos de sonido libres.

---

## ✨ Qué incluye

### Poderes

| Gesto | Poder | Detalles |
|---|---|---|
| ✋ **Palma abierta** | Círculo rúnico | 4 anillos que giran a distinta velocidad, con 36 runas del alfabeto Elder Futhark. Se proyecta en perspectiva sobre la palma y salen rayos desde las yemas hacia el borde. Funciona con una o dos manos. |
| 🤏 **Garra** (dedos medio cerrados) | Orbe de energía | Esfera brillante con anillos orbitales y crepitar interno, flotando frente a la palma, con rayos hacia los dedos. |
| 🙌 **Dos manos juntas** | Convergencia | Un orbe mayor entre ambas manos, con rayos a los 10 dedos y partículas que el orbe va absorbiendo. |
| ✊ **Puño** | Fuego verde + rayos | Llamas y tentáculos eléctricos que crecen mientras mantienes el puño cerrado. Con la carga alta salen descargas grandes hacia arriba. |
| ✊ → ✋ **Abrir el puño cargado** | Explosión arcana | Onda de choque, círculo rúnico expansivo, rayos radiales, chispas, destello y sacudida de pantalla. |

### Motor

- **Seguimiento de manos** a 30–60 FPS con MediaPipe, en GPU, con respaldo automático a CPU.
- **Suavizado One Euro** para que los puntos no tiemblen y no se note retraso.
- **Gestos por ángulos 3D** de flexión de cada dedo, con histéresis para que no parpadeen.
- **Efectos procedurales**: rayos fractales, sistema de partículas (llamas, brasas, chispas, ondas), círculos pre-renderizados por capas.
- **Bloom** (resplandor) a media resolución, y una atmósfera oscura con viñeta.
- **Sonido reactivo**: cada poder tiene un sonido al aparecer y otro en bucle mientras está activo, cuyo volumen sigue la intensidad del efecto. Hay reverb y compresor, y una versión sintetizada de respaldo para cada sonido que falte.
- **HUD** con los poderes activos, FPS y botones de control.

---

## 🧱 Stack

| Capa | Tecnología | Rol |
|---|---|---|
| Build y servidor | [Vite 8](https://vitejs.dev) | Servidor de desarrollo en `localhost` (el navegador solo da acceso a la cámara en `localhost` o HTTPS) y build de producción. |
| Lenguaje | JavaScript (ES Modules) | Sin paso de compilación extra. |
| Cámara | `getUserMedia` (Web API) | Video a 1280×720, mostrado en espejo. |
| Visión | [`@mediapipe/tasks-vision`](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) 1.3 · HandLandmarker | 21 puntos por mano, en coordenadas de imagen y en 3D en metros. |
| Suavizado | Filtro One Euro (propio) | Elimina el jitter sin añadir latencia perceptible. |
| Render | Canvas 2D con mezcla aditiva | Rayos, partículas, glifos y bloom. |
| Perspectiva | Transformación afín desde el plano 3D de la palma | El círculo se "pega" a la mano. |
| Audio | Web Audio API | Reproducción de muestras, loops, reverb por convolución y síntesis de respaldo. |

### Flujo por fotograma

```
Cámara ─▶ HandLandmarker (GPU) ─▶ Filtro One Euro ─▶ Geometría de palma + gesto
       ─▶ Controlador de poderes (niveles 0..1) ─▶ Efectos en canvas FX
       ─▶ Bloom ─▶ Composición sobre el video ─▶ Pantalla
                                    └──────────▶ Audio (eventos + loops)
```

Más detalle técnico en [STACK.md](STACK.md).

---

## 🚀 Cómo levantar el proyecto

### Requisitos

- **Node.js 20 o superior**: [nodejs.org](https://nodejs.org)
- Una **webcam**
- **Chrome o Edge** (recomendados por el rendimiento de WebGL; Firefox también funciona)

### Instalación

```bash
# 1. Entra a la carpeta del proyecto
cd C:\Users\USUARIO\Dev\myprojects\doom

# 2. Instala dependencias
npm install
```

`npm install` ejecuta solo `scripts/setup.mjs`, que copia el motor WASM de MediaPipe a
`public/mediapipe/` y descarga el modelo de manos a `public/models/`. Si la descarga falla, la
app carga el modelo desde Google al abrirse. Puedes repetir este paso con `npm run setup`.

### Ejecutar

```bash
npm run dev
```

Se abre `http://localhost:5173`. Pulsa **Activar cámara**, acepta el permiso y muestra
tus manos.

### Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo con recarga en caliente |
| `npm run build` | Build de producción en `dist/` |
| `npm run preview` | Sirve el build de producción en local |
| `npm run setup` | Vuelve a copiar el WASM y a descargar el modelo |

> Para publicarlo en internet, sube `dist/` a cualquier hosting con **HTTPS** (Vercel,
> Netlify, GitHub Pages…). Sin HTTPS el navegador bloquea la cámara.

---

## 🎮 Controles

| Tecla / botón | Acción |
|---|---|
| `S` · 🔊 | Activar o silenciar el sonido |
| `T` · 🌫 | Atmósfera oscura con viñeta |
| `D` · 🦴 | Modo depuración: esqueleto de la mano, ejes de la palma, gesto y grados de flexión |
| `B` | Activar o desactivar el bloom (útil si va lento) |

---

## 🔊 Sonidos

Los archivos están en `public/sounds/` y se cargan solos por nombre (`.wav`, `.ogg` o `.mp3`):

| Archivo | Cuándo suena |
|---|---|
| `rune_summon` · `rune_loop` | Aparece el círculo rúnico · mientras está activo |
| `orb_summon` · `orb_loop` | Aparece el orbe · mientras está activo |
| `fire_ignite` · `fire_loop` | Cierras el puño · mientras arde |
| `converge_summon` · `converge_loop` | Juntas las manos · mientras están juntas |
| `explosion` | Abres el puño cargado |
| `zap1` · `zap2` · `zap3` | Cada rayo (se alternan al azar) |

Para cambiar un sonido, reemplaza el archivo manteniendo el nombre. El volumen de cada uno se
ajusta en el objeto `VOLUME` de `src/audio/sfx.js`. Más detalles y fuentes de sonidos libres en
[`public/sounds/LEEME.md`](public/sounds/LEEME.md).

---

## 🛠 Ajustes

Los parámetros principales están en [`src/config.js`](src/config.js):

| Parámetro | Para qué sirve |
|---|---|
| `gestures.openMax` / `clawMin` / `fistMin` | Umbrales de flexión (en grados) que separan palma, garra y puño |
| `gestures.stableFrames` | Fotogramas que debe mantenerse un gesto para activarse |
| `gestures.convergeEnter` / `convergeExit` | Qué tan juntas deben estar las manos para la convergencia |
| `fx.circleRadius` | Tamaño del círculo rúnico (en tamaños de palma) |
| `fx.orbRadius` | Tamaño del orbe |
| `fx.burstMinCharge` | Segundos de puño necesarios para la explosión |
| `smoothing.*` | Suavidad frente a respuesta del seguimiento |

**Calibrar los gestos:** activa `D`, haz cada gesto y mira los grados bajo tu mano. Si la
garra se confunde con el puño, sube `fistMin`; si se confunde con la palma, sube `clawMin`.

**Cantidad de rayos del puño:** en `src/fx/powers.js`, línea
`const want = Math.round((3 + c01 * 5) * s.fire)`. El `3` son los rayos al cerrar el puño
y el `5` los que se suman a carga máxima.

---

## 🗂 Estructura

```
doom/
├─ index.html                 Página, HUD y pantalla de inicio
├─ package.json · vite.config.js
├─ STACK.md                   Documentación técnica
├─ scripts/setup.mjs          Copia el WASM y descarga el modelo
├─ public/
│  ├─ sounds/                 Efectos de sonido
│  ├─ mediapipe/              (generado) motor WASM
│  └─ models/                 (generado) hand_landmarker.task
└─ src/
   ├─ main.js                 Arranque, cámara y bucle principal
   ├─ config.js               Parámetros ajustables
   ├─ style.css               Estilos del HUD
   ├─ tracking/
   │  ├─ handTracker.js       MediaPipe (GPU → CPU)
   │  ├─ oneEuro.js           Filtro de suavizado
   │  └─ hand.js              Estado por mano: puntos, plano de palma, gesto, carga
   ├─ gestures/classify.js    Palma / garra / puño por ángulos 3D
   ├─ fx/
   │  ├─ runes.js             Alfabeto rúnico vectorial
   │  ├─ runeCircle.js        Círculo arcano por capas
   │  ├─ lightning.js         Rayos fractales
   │  ├─ particles.js         Llamas, brasas, chispas, ondas de choque
   │  ├─ orb.js               Esfera de energía
   │  └─ powers.js            Lógica de poderes por gesto
   ├─ render/compositor.js    Video espejado, atmósfera y bloom
   ├─ audio/sfx.js            Muestras, loops, reverb y síntesis de respaldo
   └─ ui/hud.js               HUD y esqueleto de depuración
```

---

## 🩺 Solución de problemas

| Problema | Solución |
|---|---|
| "Permiso de cámara denegado" | Haz clic en el candado de la barra de direcciones, permite la cámara y recarga. |
| La cámara está en uso | Cierra Zoom, Teams, OBS u otra app que la esté usando. |
| No detecta las manos | Más luz de frente, fondo sin desorden y las manos completas en el cuadro. |
| Va lento o con tirones | Desactiva el bloom (`B`), cierra pestañas pesadas y usa Chrome o Edge. En la barra inferior, `CPU` significa que no se pudo usar la GPU. |
| Los gestos se confunden | Calibra con el modo `D` (ver [Ajustes](#-ajustes)). |
| No hay sonido | Haz clic en la página (el navegador bloquea el audio hasta que interactúas) y revisa que `S` esté activo. |
| Error al cargar el modelo | Ejecuta `npm run setup` con conexión a internet. |
