# Nubo & Bruma

Juego de plataformas en pantalla fija. React gestiona los menús y el HUD. Phaser Arcade simula el movimiento a 60 pasos por segundo sobre un campo lógico de 800 × 450. Los gráficos y las fuentes se sirven localmente. Los efectos de sonido se sintetizan con Web Audio.

## Desarrollo

Con Node 24, ejecuta `npm ci` y `npm run dev`. Para generar la versión estática usa `npm run build` y compruébala con `npm run preview`.

- `npm test` comprueba física, controles, hielo, daño, combos, mapas y guardado.
- `npm run lint` ejecuta Oxlint.
- `npx playwright install chromium` prepara el navegador de pruebas.
- `npm run test:browser` compila y ejecuta la prueba sin conexión. Usa perfiles temporales, completa el primer nivel, verifica el desbloqueo y abre las cinco arenas de jefe con una partida de prueba. También abre cooperativo con emulación táctil e infinito.

## Cómo jugar

En los menús, usa flechas o WASD, cruceta o palanca izquierda. Confirma con Enter, espacio o A y vuelve con Esc, Retroceso o B. Cambia de mundo con Q/E o LB/RB. Tab y Mayús + Tab recorren las opciones disponibles. Esc o Start abren y cierran la pausa.

Muévete con A/D o flechas y salta con W, ↑ o espacio. Baja con S o ↓. Mantén F, Z o X para lanzar nieve. Pisa o dispara a un rival completamente congelado para hacerlo rodar. El hielo se rompe al cabo de seis segundos. Encadena bajas en menos de dos segundos. Las rocas rojas y los proyectiles enemigos quitan una vida.

Un mando estándar usa palanca o cruceta, A para saltar, X o gatillo derecho para disparar y Start para pausar. Con un mando en cooperativo, el teclado o los botones táctiles controlan al primer personaje. Con dos mandos se asignan por orden de conexión. En Steam Deck usa la plantilla de mando estándar.

Al perder una vida reapareces en tu posición de salida con tres segundos de invulnerabilidad. Al completar un nivel, la campaña avanza automáticamente tras la celebración.

Cada baja tiene un 8 % de probabilidad de soltar una poción si la partida continúa. Las pociones duran diez segundos. El escudo absorbe un golpe. La estrella de cada mapa vale 500 puntos. Busca 100 puntos extra en lo alto del extremo derecho. Cada nivel reinicia vidas y puntos. Los récords son locales al navegador y guardan los cinco mejores resultados de cada nivel y del modo infinito.

En Infinito, cada nueva oleada aparece a un mínimo de 150 píxeles de tu posición en el campo lógico. Desaparecen los proyectiles rivales anteriores y tienes al menos 1,5 segundos de invulnerabilidad.

## Contenido

- `src/maps.ts` contiene las 50 distribuciones y su conversión a plataformas, obstáculos y posiciones de aparición. Los pares de dígitos describen los extremos de cada tramo en una cuadrícula de diez columnas.
- `src/rules.ts` agrupa los registros de personajes, animaciones, enemigos, jefes y potenciadores, además de reglas compartidas con las pruebas.
- `src/game.ts` contiene la escena, los patrones de ataque y la simulación. Los patrones nuevos requieren implementar su comportamiento en la escena.
- `public` contiene las ilustraciones y atlas originales. Cada atlas tiene 16 celdas de 128 × 128.
- `src/save.ts` persiste ajustes, clasificación y progreso en IndexedDB mediante Dexie.

## Publicación

El flujo de GitHub Actions publica `dist` con cada push a `master`. En el repositorio de destino configura Pages con GitHub Actions y el dominio `nuboybruma.alon.one`. El DNS debe apuntar al host de Pages de la cuenta. El archivo `public/CNAME` se incluye en la compilación.

La aplicación necesita una primera carga con conexión mediante HTTPS o localhost. El service worker almacena el juego completo. Las versiones nuevas esperan a que se cierren las pestañas de la versión anterior. Para actualizar, termina la partida, cierra las ventanas de la PWA y vuelve a abrirla.
