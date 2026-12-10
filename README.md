# Traffic Escape

**Versión 7.4 · Videojuego arcade de conducción y supervivencia en 2D**

> ¿Hasta dónde puedes llegar sin chocar?

Traffic Escape es un proyecto académico de la asignatura de Compiladores desarrollado con JavaScript y Kontra.js. El jugador conduce un automóvil por una carretera infinita de tres carriles, esquiva el tráfico y trata de recorrer la mayor distancia posible para superar los récords de otros conductores.

## Características

- Menú principal con registro del nombre, clasificación y controles.
- Carretera animada, vehículos deportivos en pixel art y tráfico aleatorio.
- Cuenta regresiva de tres segundos antes de iniciar.
- Velocidad progresiva de 60 a 160 km/h y contador de distancia.
- Detección de colisiones mediante `kontra.collides()` y explosión con partículas de fuego y humo.
- Clasificación local de los cinco mejores conductores, con aviso de nuevo récord.
- Pausa, reanudación, reinicio y regreso al menú principal.
- Sonido de motor, cuenta regresiva, choque y celebración de récord; volumen ajustable.
- Movimiento del escenario suavizado, marcas viales de menor contraste y efectos sin destellos de pantalla.
- Funcionamiento local sin conexión a internet.

## Requisitos y ejecución

Se necesita un navegador moderno con JavaScript, Canvas, almacenamiento local y soporte de Web Audio para los sonidos. Para ejecutar mediante el servidor local recomendado, se requiere Python 3. No es necesario instalar Node.js, npm ni una base de datos.

1. Extraer o copiar la carpeta completa del proyecto, incluyendo `libs/kontra.min.js`.
2. Abrir una terminal en la carpeta del proyecto. En Ubuntu, por ejemplo:

   ```bash
   cd ~/Descargas/Traffic-Escape
   python3 -m http.server 8000 --bind 127.0.0.1
   ```

3. Abrir `http://localhost:8000` en el navegador.
4. Escribir el nombre del conductor y seleccionar **Iniciar juego**.

El servidor solo escucha en la computadora local; no requiere acceso a internet. Dejar la terminal abierta mientras se juega. Para detener el servidor, utilizar `Ctrl + C` en la terminal.

Si aparece `Address already in use`, comprobar primero si el servidor anterior sigue funcionando en `http://localhost:8000`. También es posible utilizar otro puerto, aunque los récords de un puerto diferente corresponden a otro almacenamiento del navegador.

## Controles

| Tecla o botón | Acción |
| --- | --- |
| ← / → | Mover el automóvil a izquierda o derecha. |
| P / Esc | Pausar o continuar durante la partida o la cuenta regresiva. |
| R / Enter | Reintentar después de perder. |
| N | Regresar al menú después de perder. |
| Pausa | Abrir el menú de pausa. |
| Sonido / Volumen general | Activar, silenciar o ajustar el audio desde la pausa. |

El juego también se pausa automáticamente al perder el foco de la ventana o al ocultarse la pestaña durante la conducción o la cuenta regresiva.

## Mecánica del juego

El automóvil del jugador se mantiene cerca de la parte inferior del lienzo. Las flechas modifican su posición horizontal dentro de los límites de la carretera. Los obstáculos se generan en carriles aleatorios y se desplazan hacia abajo; el escenario también se desplaza para simular el avance.

La distancia aumenta en cada actualización según la velocidad simulada. Cada 100 metros se incrementa la velocidad en 10 km/h, hasta un máximo de 160 km/h. También disminuye el intervalo de aparición de los obstáculos hasta un mínimo establecido. El desplazamiento visual del fondo se calcula por separado para que no aumente tan bruscamente como el tráfico.

Al detectar una colisión, se detiene la conducción, se registra la distancia, se reproduce la explosión y aparece la pantalla de fin de partida con la clasificación. El jugador puede reintentar o regresar al menú.

## Récords

Los resultados se guardan mediante `localStorage`, bajo la clave `traffic_escape_records`. Se conserva la mejor distancia por nombre dentro de la clasificación de cinco conductores. Los récords se ordenan de mayor a menor.

Los datos pertenecen al navegador, perfil y origen web utilizados. Por ello se recomienda mantener la misma dirección `http://localhost:8000`. No existe una clasificación global en línea: otros navegadores, equipos o la publicación en GitHub Pages tendrán su propia tabla. Borrar los datos del sitio puede eliminar los récords. El ZIP del código no contiene las puntuaciones guardadas.

## Tecnologías

| Tecnología | Aplicación |
| --- | --- |
| HTML5 | Estructura, formularios, menús y lienzo de juego. |
| CSS3 | Diseño, distribución adaptable e interfaz. |
| JavaScript | Reglas, estados, puntuaciones y eventos. |
| Kontra.js 10.0.2 | Sprites, teclado, bucle y detección de colisiones. |
| Canvas 2D | Renderizado del escenario, automóviles y partículas. |
| SVG | Elementos gráficos de la interfaz, como el velocímetro. |
| Web Audio API | Síntesis local del motor y efectos de sonido. |
| localStorage | Persistencia de los récords en el navegador. |

## Estructura del proyecto

```text
Traffic-Escape/
├── index.html             # Menús, controles, HUD y canvas
├── style.css              # Estilos de la interfaz
├── game.js                # Configuración, estados y lógica principal
├── graphics.js            # Escenario, vehículos y cuenta de salida
├── audio.js               # Motor y efectos sonoros
├── effects.js             # Partículas de explosión
├── interface.js           # Menús, HUD, ranking y eventos
├── records.js             # Clasificación y almacenamiento
├── libs/
│   ├── kontra.min.js      # Librería local, versión 10.0.2
│   └── LICENSE-kontra.txt # Aviso de licencia de la dependencia
├── assets/                # Carpetas reservadas para recursos opcionales
│   ├── images/
│   └── sounds/
├── docs/
│   └── GUIA-TECNICA.md    # Funcionamiento interno y configuración
└── README.md
```

Las carpetas `assets/images` y `assets/sounds` pueden estar vacías: los gráficos del juego y los sonidos se generan por código. Git no registra carpetas vacías; no son necesarias para ejecutar esta versión.

## Organización de la versión 7.4

Se separaron las responsabilidades de `game.js` en cuatro archivos auxiliares. Las constantes de configuración, la creación de vehículos, el movimiento, la dificultad, las colisiones, los estados y `GameLoop()` siguen en `game.js`. Los scripts clásicos se cargan en orden desde `index.html`, comparten las variables del juego y se inicializan desde `game.js` al final. No se requiere un empaquetador ni conexión a internet. La mecánica y los recursos de la versión 7.3 no se modificaron.

[**Jugar en GitHub Pages**](https://fabianbv3.github.io/Traffic-Escape/)

## Documentación técnica

Consultar la [guía técnica](docs/GUIA-TECNICA.md) para conocer el ciclo del videojuego, las funciones utilizadas de Kontra.js y las variables principales que permiten modificarlo.

## Pruebas

Comprobar el inicio de partida, movimiento, colisiones, aumento de dificultad, clasificación, pausa, audio y funcionamiento con el Wi-Fi desactivado. Después de cerrar y abrir el navegador, verificar la persistencia de los récords usando el mismo origen local. La versión 7.3 elimina el claxon y el efecto de adelantamiento, y mejora la continuidad sonora del motor.

## Referencias y créditos

- [Repositorio de ejemplos utilizado en clase](https://github.com/mergutm/kontra).
- [Kontra.js — repositorio oficial](https://github.com/straker/kontra), de Steven Lambert y colaboradores.
- [Documentación de Kontra.js](https://straker.github.io/kontra/).

Kontra.js se distribuye bajo la licencia MIT. Se incluye el texto original de su licencia en [`libs/LICENSE-kontra.txt`](libs/LICENSE-kontra.txt). Este aviso corresponde a la librería, no establece una licencia para el resto del proyecto.
