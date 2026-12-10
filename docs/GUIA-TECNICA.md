# Traffic Escape 7.4 — Guía técnica

Documento de apoyo para el mantenimiento del proyecto y su defensa académica.

## 1. Organización y flujo de ejecución

`index.html` carga, en orden, `libs/kontra.min.js`, `records.js`, `graphics.js`, `audio.js`, `effects.js`, `interface.js` y `game.js`. Se utilizan scripts clásicos que comparten el ámbito global; los auxiliares declaran sus funciones y `game.js` inicializa el lienzo, el teclado, el jugador, el escenario, los eventos de interfaz y el bucle. La versión 7.4 reorganiza el código sin cambiar las reglas de la versión 7.3.

| Archivo | Responsabilidad |
| --- | --- |
| `game.js` | Constantes, jugador, tráfico, movimiento, distancia, dificultad, estados, colisiones y GameLoop. |
| `graphics.js` | Escenario, vehículos y dibujo de cuenta regresiva. |
| `audio.js` | Web Audio, motor, volumen y sonidos. |
| `effects.js` | Creación, actualización y dibujo de partículas de explosión. |
| `interface.js` | Menús, HUD, clasificación, resultado y eventos de botones/teclado. |
| `records.js` | Almacenamiento local de récords. |

El canvas tiene una resolución lógica de 600 × 700 píxeles. CSS controla su presentación en pantalla. Los menús y el HUD pertenecen al DOM; el escenario y los automóviles se dibujan en Canvas.

Estados de `estadoJuego`:

| Estado | Comportamiento |
| --- | --- |
| `MENU` | Registro del conductor y navegación. |
| `RECORDS` | Consulta de clasificación. |
| `CONTROLES` | Consulta de instrucciones. |
| `CUENTA` | Cuenta regresiva, sin avance de distancia ni tráfico. |
| `JUGANDO` | Actualización normal del juego. |
| `PAUSA` | Congela la partida y detiene el audio; conserva el estado previo. |
| `EXPLOSION` | Actualiza partículas de la explosión, no la conducción. |
| `GAMEOVER` | Presenta el resultado y las opciones de reinicio. |

El bucle `GameLoop({ fps: FPS, update, render })` usa 60 actualizaciones lógicas por segundo como objetivo. `update()` cambia el estado; `render()` representa el estado actual. No se debe confundir la frecuencia de actualización con la cantidad real de fotogramas mostrados por el monitor.

## 2. Funciones de Kontra.js

| Función | Uso en el proyecto |
| --- | --- |
| `init("game")` | Obtiene el canvas y su contexto. |
| `initKeys()` | Habilita la lectura del teclado. |
| `keyPressed()` | Detecta las flechas para mover al jugador. |
| `Sprite()` | Crea el jugador, los obstáculos y las partículas. |
| `sprite.update()` | Aplica las velocidades de obstáculos y partículas. |
| `collides(jugador, obstaculo)` | Comprueba la superposición rectangular de los vehículos. |
| `GameLoop()` y `loop.start()` | Configuran e inician la actualización y el dibujado. |

En la versión definitiva `dibujarAuto()` dibuja los vehículos manualmente con Canvas; los sprites de Kontra conservan las coordenadas, dimensiones, propiedades y comportamiento necesarios para la lógica. No se utiliza `SpriteSheet()` ni se llama a `auto.render()` en el dibujo final de los vehículos.

## 3. Generación de tráfico y movimiento

`crearObstaculo()` utiliza `Math.random()` y `Math.floor()` para elegir un carril entre 0 y `NUM_CARRILES - 1` y un color de `COLORES_TRAFICO`. El obstáculo nace en `y = -ALTO_AUTO`, centrado en su carril, y se agrega a `obstaculos`.

La posición horizontal se calcula con:

```javascript
CARRETERA_X + carril * ANCHO_CARRIL + (ANCHO_CARRIL - ANCHO_AUTO) / 2
```

En cada actualización se asigna `dy = velocidadTrafico`, se llama a `obstaculo.update()` y se eliminan del arreglo los vehículos que han salido de la parte inferior. Las flechas modifican `jugador.x` y una expresión con `Math.max()` y `Math.min()` impide salir de la carretera.

## 4. Distancia y dificultad

`actualizarDistancia()` suma metros simulados por actualización:

```javascript
distancia += (velocidad / 3.6) / FPS;
```

La división entre 3.6 convierte km/h a m/s. A 60 km/h se recorren aproximadamente 16.67 m/s o 0.2778 m por actualización de 1/60 s. Esta es una simulación arcade, no un modelo físico de conducción.

`actualizarDificultad()` calcula el nivel como `Math.floor(distancia / DISTANCIA_INCREMENTO)`. La velocidad se limita a 160 km/h; la frecuencia de aparición se incrementa reduciendo el intervalo de tráfico. El tráfico se desplaza a `(velocidad / 15) * 1.25` píxeles por actualización. El fondo se desplaza independientemente entre 3 y 5 píxeles por actualización.

| Distancia | Velocidad | Intervalo de tráfico | Movimiento del fondo |
| --- | ---: | ---: | ---: |
| 0 m | 60 km/h | 75 actualizaciones | 3 px/act. |
| 100 m | 70 km/h | 71 actualizaciones | 3.2 px/act. |
| 500 m | 110 km/h | 55 actualizaciones | 4 px/act. |
| 1000 m | 160 km/h | 35 actualizaciones | 5 px/act. |

A partir de 1000 metros, ambas configuraciones de dificultad quedan en sus límites actuales.

## 5. Colisiones y explosión

`detectarColisiones()` recorre los obstáculos. La condición `collides(jugador, obstaculo)` verifica si sus rectángulos se superponen. No exige igualdad exacta de coordenadas ni evalúa cada píxel de la silueta deportiva.

Cuando la condición es verdadera:

1. `crearExplosion()` (en `effects.js`) genera 45 partículas, cambia el estado a `EXPLOSION` y detiene el motor.
2. `Records.guardarRecord(nombreJugador, distancia)` registra la marca y devuelve si supera el récord anterior.
3. `actualizarHUD()` refleja el nuevo récord.
4. `actualizarExplosion()` mueve las partículas y llama a `mostrarFin()` después de 45 actualizaciones (aproximadamente 0.75 s).

El choque se procesa una vez porque las siguientes actualizaciones ejecutan la rama de explosión en lugar de la de conducción.

## 6. Renderizado y comodidad visual

`crearEscenario()` dibuja un fondo auxiliar de 720 píxeles de altura con asfalto, banquetas, césped, árboles y arbustos. Se construye una vez mediante Canvas y una semilla fija para las texturas. `dibujarCarretera()` copia ese lienzo dos veces, con un desplazamiento cíclico, evitando regenerar toda la vegetación en cada fotograma.

`dibujarAuto(auto)` utiliza una cuadrícula de 22 × 40 unidades, escalada al ancho y alto del sprite. El color del jugador es azul con franja blanca; los obstáculos se distinguen por su color. Se conservan marcas viales grises y un desplazamiento visual limitado. La explosión no produce destellos de pantalla ni vibración de cámara.

## 7. Récords y pausa

`Records` encapsula la clasificación, ordenamiento y almacenamiento local. Las funciones utilizadas son `obtenerRecords()`, `obtenerMejorRecord()`, `guardarRecord()` y `almacenamientoDisponible()`. `dibujarRanking()` (en `interface.js`) crea los elementos de lista de la interfaz; en el código actual muestra cinco posiciones.

`pausarJuego()` guarda el estado anterior, pasa a `PAUSA` y detiene el audio. La rama de conducción del bucle no se ejecuta en pausa. `continuarJuego()` recupera el estado guardado. `reiniciarJuego()` limpia los obstáculos, partículas y contadores sin borrar los récords.

## 8. Audio

`prepararAudio()` inicializa Web Audio API después de una interacción. `parametrosMotor()` calcula un régimen simulado entre 2500 y 4800 rpm. `iniciarMotor()` crea una mezcla de osciladores, armónicos y ruido filtrado; `actualizarMotor()` ajusta sus frecuencias y ganancias gradualmente con `setTargetAtTime()`.

`sonidoChoque()` combina ruido filtrado y un tono grave descendente. `tonoAudio()` genera los avisos de salida y `sonidoRecord()` reproduce una breve secuencia de notas. `detenerMotor()` y `detenerEfectos()` se encargan de detener el audio al pausar, salir o chocar. El claxon y el sonido de adelantamiento no están presentes en esta versión. No se utilizan grabaciones externas.

## 9. Variables de configuración

Estas constantes se encuentran al principio de `game.js` (salvo el límite de clasificación, en `records.js`).

| Constante | Valor actual | Uso |
| --- | --- | --- |
| `NUM_CARRILES` | 3 | Cantidad de carriles. |
| `ANCHO_CARRETERA` | 390 | Anchura lógica de la carretera, en px. |
| `ANCHO_BANQUETA` | 20 | Anchura de cada banqueta, en px. |
| `ANCHO_AUTO` / `ALTO_AUTO` | 44 / 80 | Dimensiones lógicas de los vehículos, en px. |
| `VELOCIDAD_JUGADOR` | 6 | Movimiento lateral, en px/actualización. |
| `VELOCIDAD_INICIAL` | 60 | Velocidad inicial, en km/h. |
| `VELOCIDAD_MAXIMA` | 160 | Límite de velocidad, en km/h. |
| `INCREMENTO_VELOCIDAD` | 10 | Aumento por nivel, en km/h. |
| `DISTANCIA_INCREMENTO` | 100 | Metros necesarios para incrementar nivel. |
| `INTERVALO_INICIAL` / `INTERVALO_MINIMO` | 75 / 35 | Actualizaciones entre vehículos. |
| `FPS` | 60 | Frecuencia lógica objetivo. |
| `SCROLL_VISUAL_INICIAL` / `SCROLL_VISUAL_MAXIMO` | 3 / 5 | Desplazamiento del escenario en px/actualización. |
| `COLOR_LINEAS` | `#a0a4a9` | Color de marcas viales. |
| `LARGO_LINEAS` / `PERIODO_LINEAS` | 68 / 144 | Longitud y repetición de las líneas, en px. |
| `CICLO_ESCENARIO` | 720 | Altura del fondo repetible, en px. |
| `NUM_PARTICULAS` | 45 | Partículas de la explosión. |
| `DURACION_EXPLOSION` | 45 | Duración en actualizaciones. |
| `SEGUNDOS_SALIDA` | 3 | Cuenta regresiva. |
| `VOLUMEN_INICIAL` | 35 | Volumen porcentual inicial. |
| `MAX_RECORDS` | 5 | Límite de clasificación en `records.js`. |

## 10. Modificaciones de práctica

Hacer una copia del proyecto antes de experimentar y comprobar cada cambio con el navegador.

| Petición | Dónde modificar | Qué revisar |
| --- | --- | --- |
| Cambiar el color del jugador | `color` del `Sprite` jugador | Usar un color hexadecimal de seis dígitos. |
| Añadir un cuarto carril | `NUM_CARRILES = 4` | Líneas, aparición y espacio disponible. |
| Cambiar la velocidad inicial | `VELOCIDAD_INICIAL` | Mantenerla por debajo de la máxima. |
| Cambiar el límite de velocidad | `VELOCIDAD_MAXIMA` | Velocímetro, dificultad y jugabilidad. |
| Aumentar tráfico | `INTERVALO_INICIAL`, `INTERVALO_MINIMO` | Mantener un intervalo positivo y suficiente separación. |
| Aumentar distancia entre niveles | `DISTANCIA_INCREMENTO` | Cambiar también el texto fijo de controles en `index.html`. |
| Cambiar tamaño de carros | `ANCHO_AUTO`, `ALTO_AUTO` | Colisiones, separación lateral y posición inicial. |
| Cambiar cantidad de récords | `MAX_RECORDS` en `records.js` y límite del `for` en `dibujarRanking()` de `interface.js` | Actualizar los textos de la interfaz y validar espacio. |
| Suavizar aún más el fondo | `SCROLL_VISUAL_INICIAL`, `SCROLL_VISUAL_MAXIMO` | No alterar `velocidadTrafico` si se desea conservar la dificultad. |
| Cambiar líneas de carretera | `COLOR_LINEAS`, `LARGO_LINEAS`, `PERIODO_LINEAS` | El período debe dividir el ciclo de escenario para conservar continuidad. |

## 11. Alcance y comprobaciones

La clasificación no se sincroniza entre equipos; no hay servidor de puntuaciones ni cuentas en línea. Las colisiones son rectangulares. La velocidad es una variable de una simulación arcade. La ausencia de destellos y la reducción del movimiento del fondo ayudan a disminuir la carga visual, pero no garantizan comodidad para todas las personas.

Pruebas recomendadas para una copia de entrega: inicio, desplazamiento lateral, límites, tráfico, colisión, explosión, reinicio, pausa, reanudación, volumen, clasificación, persistencia tras cerrar el navegador y ejecución desconectada de internet.
