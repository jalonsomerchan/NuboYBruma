# Nubo & Bruma

Juego de plataformas en pantalla fija. React gestiona los menús y el HUD. Phaser Arcade simula el movimiento a 60 pasos por segundo sobre un campo lógico de 800 × 450. Los gráficos y las fuentes se sirven localmente. Los efectos de sonido se sintetizan con Web Audio.

## Desarrollo

Con Node 24, ejecuta `npm ci` y `npm run dev`. Para generar la versión estática usa `npm run build` y compruébala con `npm run preview`.

- `npm test` comprueba física, controles, hielo, daño, combos, mapas y guardado.
- `npm run lint` ejecuta Oxlint.
- `npx playwright install chromium` prepara el navegador de pruebas.
- `npm run test:browser` compila y ejecuta la prueba sin conexión. Usa perfiles temporales, completa el primer nivel, verifica el desbloqueo y abre las quince arenas de jefe con una partida de prueba. También abre cooperativo con emulación táctil y supervivencia.

## Cómo jugar

En los menús, usa flechas o WASD, cruceta o palanca izquierda. Confirma con Enter, espacio o A y vuelve con Esc, Retroceso o B. Cambia de mundo con Q/E o LB/RB. Tab y Mayús + Tab recorren las opciones disponibles. Esc o Start abren y cierran la pausa.

Muévete con A/D o flechas y salta con W, ↑ o espacio. Baja con S o ↓. Mantén F, Z o X para lanzar nieve. Empuja de lado o dispara a un rival completamente congelado para hacerlo rodar. Al aterrizar sobre una bola, esta salta y tú rebotas por encima; funciona también con una bola que ya rueda. Si cruzas una bola en movimiento, te arrastra y te protege de enemigos y proyectiles; salta para separarte. Los pinchos siguen siendo peligrosos. Los enemigos terrestres recorren plataformas y buscan saltos o descensos según su tipo. La nieve parcial inmoviliza al enemigo y hace seguro tocarlo. Si no recibe otro disparo en dos segundos, se derrite por completo; la bola completa permanece seis segundos. Los jefes solo pierden vida con cada impacto y no se congelan. Al abandonar una bola, recibes medio segundo de inmunidad. Encadena bajas en menos de dos segundos. Las bolas rebotan tres veces y se rompen al cuarto choque contra una pared. Los disparos rivales son llamaradas con estela. Los pinchos del suelo avisan con una exclamación y una luz ámbar antes de salir. Solo hacen daño al estar completamente levantados, cuando la luz está roja.

Un mando estándar usa palanca o cruceta, A para saltar, X o gatillo derecho para disparar y Start para pausar. Con un mando en cooperativo, el teclado o los botones táctiles controlan al primer personaje. Con dos mandos se asignan por orden de conexión. En Steam Deck usa la plantilla de mando estándar.

Al perder una vida, el espíritu del héroe asciende y desaparece. Si quedan vidas, reapareces en tu posición de salida con tres segundos de invulnerabilidad. Al completar un nivel, la campaña avanza automáticamente tras la celebración.

Cada baja tiene un 8 % de probabilidad de soltar una poción si la partida continúa. Las tres pociones duran hasta que el héroe pierde una vida y pueden combinarse: roja (velocidad), azul (dos impactos de congelación por disparo) y amarilla (mayor alcance). Sin pociones, el movimiento es más lento y los disparos recorren una parábola corta. Al perder una vida se pierden sus efectos. La estrella de cada mapa vale 500 puntos. Busca 100 puntos extra en lo alto del extremo derecho. Cada nivel reinicia vidas y puntos. Los récords son locales al navegador y guardan los cinco mejores resultados de cada nivel y de cada pantalla de supervivencia.

En Supervivencia puedes elegir cualquiera de las 100 pantallas sin desbloquearlas en campaña. Cada oleada (incluida la primera) aparece a un mínimo de 150 píxeles de tu posición en el campo lógico. Desaparecen los proyectiles rivales anteriores y tienes al menos 1,5 segundos de invulnerabilidad.

## Campaña

Los cinco mundos iniciales conservan sus diez niveles. Al derrotar a Tempestad en el nivel 50, la campaña continúa en el Puerto del naufragio. Si tu partida se guardó con la versión anterior y ya completaste el juego, vuelve a ganar el 50 para abrir el 51. La versión anterior no distinguía las victorias finales de las derrotas en sus récords.

| Niveles | Mundo | Jefe |
|---|---|---|
| 51–55 | Puerto del naufragio | Almirante Colmillo |
| 56–60 | Fábrica de las horas | Rey Péndulo |
| 61–65 | Jardín de jade | Sierpe de jade |
| 66–70 | Caldera de obsidiana | Basalto |
| 71–75 | Arrecife sumergido | Reina Nácar |
| 76–80 | Dunas del eclipse | Helión |
| 81–85 | Necrópolis de niebla | Doctor Corvo |
| 86–90 | Gruta de esporas | Micelio |
| 91–95 | Observatorio sideral | Mantarraya astral |
| 96–100 | Trono de la aurora | Fénix boreal |

Pinza polar dispara en ambas direcciones. El zorro de cuerda encadena dos carreras. El escarabajo jade salta hacia ti y resiste ocho impactos. La medusa abisal cubre la zona inferior con tres disparos. El búho vigía apunta a tu posición futura y la liebre de acero ataca con saltos rápidos. Fíjate en la exclamación antes del ataque.

## Contenido

- `src/expansion.ts` define las plataformas, las patrullas y los obstáculos de los mundos 6 a 15. `src/attacks.ts` contiene los patrones de disparo.

- `src/maps.ts` reúne las 100 distribuciones y su conversión a plataformas, obstáculos y posiciones de aparición. Los pares de dígitos describen los extremos de cada tramo en una cuadrícula de diez columnas.
- `src/rules.ts` agrupa los registros de personajes, animaciones, enemigos, jefes y potenciadores, además de reglas compartidas con las pruebas.
- `src/game.ts` contiene la escena, los patrones de ataque y la simulación. Los patrones nuevos requieren implementar su comportamiento en la escena.
- `public` contiene las ilustraciones y atlas originales. Cada atlas tiene 16 celdas de 128 × 128.
- `src/save.ts` persiste ajustes, clasificación y progreso en IndexedDB mediante Dexie.

## Publicación

El flujo de GitHub Actions publica `dist` con cada push a `master`. En el repositorio de destino configura Pages con GitHub Actions y el dominio `nuboybruma.alon.one`. El DNS debe apuntar al host de Pages de la cuenta. El archivo `public/CNAME` se incluye en la compilación.

La aplicación necesita una primera carga con conexión mediante HTTPS o localhost. El service worker almacena el juego completo. Las versiones nuevas esperan a que se cierren las pestañas de la versión anterior. Para actualizar, termina la partida, cierra las ventanas de la PWA y vuelve a abrirla.
