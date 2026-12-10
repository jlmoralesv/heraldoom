# Sonidos

Este directorio incluye los 12 archivos `.wav` (estéreo, 44.1 kHz, con loops sin cortes) usados por el simulador.
Puedes reemplazar cualquiera poniendo un archivo con el **mismo nombre** (`.wav`, `.ogg` o `.mp3`, en ese orden de prioridad).
Si falta alguno, el simulador usa su versión sintetizada de respaldo. Recarga la página después de añadirlos;
en la consola del navegador (F12) aparece `🔊 Sonidos cargados: ...`.

| Archivo | Cuándo suena | Qué buscar (términos en inglés) | Duración ideal |
|---|---|---|---|
| `explosion` | Abrir el puño cargado | `cinematic explosion`, `magic impact boom`, `energy blast trailer hit` | 2–4 s |
| `rune_summon` | Aparece el círculo de runas | `magic spell cast`, `rune activation`, `arcane summon shimmer` | 1–2 s |
| `rune_loop` | Mientras el círculo está activo | `magic aura loop`, `mystical hum loop`, `spell ambience loop` | 3–10 s, en bucle sin cortes |
| `orb_summon` | Aparece el orbe (garra) | `energy charge up`, `power orb whoosh` | 0,5–1,5 s |
| `orb_loop` | Mientras el orbe está activo | `energy ball loop`, `plasma hum loop` | bucle |
| `fire_ignite` | Cierras el puño | `fire ignite whoosh`, `flame burst` | 0,5–1,5 s |
| `fire_loop` | Mientras el puño arde | `fire loop`, `magic fire crackle loop` | bucle |
| `converge_summon` | Juntas las dos manos | `power surge`, `dark magic rise`, `energy build up` | 1–2 s |
| `converge_loop` | Mientras las manos están juntas | `intense energy loop`, `electric field hum loop` | bucle |
| `zap1`, `zap2`, `zap3` | Cada rayo (se alternan al azar) | `electric zap`, `lightning crackle short`, `spark` | 0,1–0,5 s |

Los loops deben tener el inicio y el final empalmados (busca "seamless loop"), si no se oye un clic.

## Dónde conseguirlos (revisa la licencia de cada archivo)
- **Freesound.org**: el más grande; filtra por licencia *Creative Commons 0* para no tener que dar crédito.
- **Pixabay** (sección *Sound Effects*): gratis, sin registro para muchos archivos.
- **Mixkit.co** (*Free Sound Effects*): pocos pero de calidad cinematográfica.
- **Sonniss GDC Game Audio Bundle**: paquetes de varios GB de efectos profesionales, libres de regalías.
- **ZapSplat.com**: enorme; la cuenta gratuita pide atribución.

Ajusta volúmenes en `src/audio/sfx.js` → objeto `VOLUME`.
