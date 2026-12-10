// Todos los parámetros ajustables del simulador en un solo lugar.
export const CONFIG = {
  camera: { width: 1280, height: 720, fps: 60 },

  tracking: {
    numHands: 2,
    minDetection: 0.6,
    minPresence: 0.5,
    minTracking: 0.5,
    lostGraceMs: 250, // tiempo que se mantiene la mano tras perder la detección
  },

  // Filtro One Euro (coordenadas normalizadas 0..1)
  smoothing: { minCutoff: 1.6, beta: 18, dCutoff: 1.0 },

  gestures: {
    // Flexión media (grados) de índice..meñique: suma de MCP+PIP+DIP
    openMax: 60, // por debajo → mano abierta
    clawMin: 80, // garra entre clawMin y fistMin
    fistMin: 185, // por encima → puño
    stableFrames: 3, // fotogramas consecutivos para confirmar un gesto
    convergeEnter: 3.0, // distancia entre palmas (en tamaños de palma) para unir poderes
    convergeExit: 3.7,
  },

  fx: {
    color: '#5dff8a',
    circleRadius: 1.55, // radio del círculo en tamaños de palma
    circleMinSquash: 0.22, // achatamiento mínimo por perspectiva
    orbRadius: 0.55,
    fadeIn: 7, // velocidad de aparición (1/s)
    fadeOut: 5,
    burstMinCharge: 0.35, // segundos de puño necesarios para estallar
    bloom: true,
  },
};
