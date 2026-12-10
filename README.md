# ARCANA — Simulador de hechicería con las manos

Pon tus manos frente a la cámara y lanza poderes de energía verde: círculos de runas
pegados a la palma, orbes, rayos, fuego y explosiones. Detalles técnicos en [STACK.md](STACK.md).

## Requisitos
- **Node.js 20 o superior** (https://nodejs.org)
- Una webcam y **Chrome o Edge** (recomendados por el rendimiento de WebGL)

## Instalación y uso
```bash
cd C:\Users\USUARIO\Dev\myprojects\doom
npm install      # instala dependencias, copia el WASM y descarga el modelo de manos
npm run dev      # abre http://localhost:5173
```
Pulsa **Activar cámara** y acepta el permiso.

## Gestos
| Gesto | Poder |
|---|---|
| ✋ Palma abierta | Círculo rúnico sobre la palma (se inclina con tu mano) + rayos desde los dedos |
| 🤏 Garra (dedos medio cerrados, como sosteniendo una bola) | Orbe de energía |
| 🙌 Dos manos cerca, una frente a otra | Orbe de convergencia con rayos a los 10 dedos |
| ✊ Puño | Fuego verde que se va cargando |
| ✊ → ✋ Abrir el puño después de ~0,5 s | Explosión arcana |

## Teclas
`S` sonido · `T` atmósfera oscura · `D` esqueleto de la mano (depuración) · `B` bloom

## Ajustes
Todo lo ajustable está en `src/config.js`:
- Si la garra se confunde con la palma abierta o con el puño, activa `D` para ver los grados
  de flexión y ajusta `openMax`, `clawMin` y `fistMin`.
- `circleRadius` cambia el tamaño del círculo; `convergeEnter` define qué tan juntas deben estar las manos.

## Consejos
- Buena luz de frente y las manos completas dentro del cuadro.
- Si va lento, desactiva el bloom con `B`.
