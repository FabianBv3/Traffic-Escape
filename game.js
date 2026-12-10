// Traffic Escape 7.4: configuración y lógica principal.

const { init, Sprite, GameLoop, initKeys, keyPressed, collides } = kontra;
const { canvas, context } = init("game");
initKeys();

const NUM_CARRILES = 3;
const ANCHO_CARRETERA = 390;
const ANCHO_BANQUETA = 20;
const ANCHO_AUTO = 44;
const ALTO_AUTO = 80;
const VELOCIDAD_JUGADOR = 6;
const VELOCIDAD_INICIAL = 60;
const VELOCIDAD_MAXIMA = 160;
const INCREMENTO_VELOCIDAD = 10;
const DISTANCIA_INCREMENTO = 100;
const INTERVALO_INICIAL = 75;
const INTERVALO_MINIMO = 35;
const FPS = 60;
const SCROLL_VISUAL_INICIAL = 3;
const SCROLL_VISUAL_MAXIMO = 5;
const COLOR_LINEAS = "#a0a4a9";
const LARGO_LINEAS = 68;
const PERIODO_LINEAS = 144;
// 720 es múltiplo de los períodos de líneas, banquetas y árboles.
const CICLO_ESCENARIO = 720;
const DURACION_EXPLOSION = 45;
const NUM_PARTICULAS = 45;
const SEGUNDOS_SALIDA = 3;
const VOLUMEN_INICIAL = 35;
const CARRETERA_X = (canvas.width - ANCHO_CARRETERA) / 2;
const ANCHO_CARRIL = ANCHO_CARRETERA / NUM_CARRILES;
const COLORES_TRAFICO = ["#e04444", "#f5c730", "#9d55d9", "#ee892b", "#eeeeee"];

let estadoJuego = "MENU";
let nombreJugador = "";
let distancia = 0;
let velocidad = VELOCIDAD_INICIAL;
let velocidadEscenario = SCROLL_VISUAL_INICIAL;
let velocidadTrafico = 5;
let intervaloTrafico = INTERVALO_INICIAL;
let desplazamiento = 0;
let contadorTrafico = 0;
let obstaculos = [];

let nuevoRecord = false;
let sonidoActivado = true;

let volumen = VOLUMEN_INICIAL / 100;

let cuentaSalida = 0;
let segundosMostrados = 0;
let avisoSalida = 0;
let estadoAntesPausa = "JUGANDO";
let recordAlInicio = 0;
let recordAnunciado = false;

const jugador = Sprite({
    x: (canvas.width - ANCHO_AUTO) / 2,
    y: canvas.height - 115,
    width: ANCHO_AUTO,
    height: ALTO_AUTO,
    color: "#1686e8"
});

const escenario = crearEscenario();

function actualizarDificultad() {
    const nivel = Math.floor(distancia / DISTANCIA_INCREMENTO);
    velocidad = Math.min(VELOCIDAD_MAXIMA, VELOCIDAD_INICIAL + nivel * INCREMENTO_VELOCIDAD);
    // El tráfico conserva la dificultad original; solo cambia el fondo.
    velocidadTrafico = (velocidad / 15) * 1.25;
    const progresoVisual = Math.max(0, Math.min(1,
        (velocidad - VELOCIDAD_INICIAL) /
        Math.max(1, VELOCIDAD_MAXIMA - VELOCIDAD_INICIAL)
    ));
    velocidadEscenario = SCROLL_VISUAL_INICIAL +
        progresoVisual * (SCROLL_VISUAL_MAXIMO - SCROLL_VISUAL_INICIAL);
    intervaloTrafico = Math.max(INTERVALO_MINIMO, INTERVALO_INICIAL - nivel * 4);
}

function actualizarDistancia() {
    distancia += (velocidad / 3.6) / FPS;
    actualizarDificultad();
    actualizarHUD();
}

function crearObstaculo() {
    const carril = Math.floor(Math.random() * NUM_CARRILES);
    const color = COLORES_TRAFICO[Math.floor(Math.random() * COLORES_TRAFICO.length)];
    obstaculos.push(Sprite({
        x: CARRETERA_X + carril * ANCHO_CARRIL + (ANCHO_CARRIL - ANCHO_AUTO) / 2,
        y: -ALTO_AUTO,
        width: ANCHO_AUTO,
        height: ALTO_AUTO,
        color: color,
        dy: velocidadTrafico
    }));
}

function comprobarRecordEnJuego() {
    if (!recordAnunciado && recordAlInicio > 0 && Math.floor(distancia) > recordAlInicio) {
        recordAnunciado = true;
        sonidoRecord();
    }
}

function actualizarCuentaSalida() {
    const segundos = Math.ceil(cuentaSalida / FPS);
    if (segundos !== segundosMostrados && audioListo()) {
        segundosMostrados = segundos;
        tonoAudio(440, .16, .17);
    }
    cuentaSalida--;
    if (cuentaSalida <= 0) {
        estadoJuego = "JUGANDO";
        avisoSalida = Math.round(FPS * .65);
        tonoAudio(880, .22, .19);
        actualizarMotor();
    }
}

function detectarColisiones() {
    for (const obstaculo of obstaculos) {
        if (collides(jugador, obstaculo)) {
            crearExplosion();
            nuevoRecord = Records.guardarRecord(nombreJugador, distancia);
            actualizarHUD();
            break;
        }
    }
}

function reiniciarJuego() {
    detenerMotor();
    detenerEfectos();
    jugador.x = (canvas.width - jugador.width) / 2;
    jugador.y = canvas.height - 115;
    obstaculos = [];
    particulas = [];
    desplazamiento = 0;
    contadorTrafico = 0;
    contadorExplosion = 0;
    distancia = 0;
    nuevoRecord = false;
    recordAlInicio = Records.obtenerMejorRecord();
    recordAnunciado = false;
    cuentaSalida = SEGUNDOS_SALIDA * FPS;
    segundosMostrados = 0;
    avisoSalida = 0;
    actualizarDificultad();
    actualizarHUD();
    $("panelPausa").hidden = true;
    $("panelFin").hidden = true;
    $("btnPausa").disabled = false;
    estadoJuego = "CUENTA";
    mostrarPantalla("pantallaJuego");
    document.activeElement?.blur();
    prepararAudio();
}

function pausarJuego() {
    if (!["JUGANDO", "CUENTA"].includes(estadoJuego)) return;
    estadoAntesPausa = estadoJuego;
    estadoJuego = "PAUSA";
    detenerMotor();
    detenerEfectos();
    $("distanciaPausa").textContent = Math.floor(distancia);
    $("panelPausa").hidden = false;
    $("btnContinuar").focus();
}

function continuarJuego() {
    if (estadoJuego !== "PAUSA") return;
    estadoJuego = estadoAntesPausa;
    prepararAudio();
    if (estadoJuego === "JUGANDO") actualizarMotor();
    else segundosMostrados = 0;
    $("panelPausa").hidden = true;
    document.activeElement?.blur();
}

function volverMenu() {
    detenerMotor();
    detenerEfectos();
    estadoJuego = "MENU";
    $("panelPausa").hidden = true;
    $("panelFin").hidden = true;
    mostrarPantalla("menu");
    $("nombre").focus();
}

const loop = GameLoop({
    fps: FPS,
    update() {
        if (estadoJuego === "EXPLOSION") { actualizarExplosion(); return; }
        if (estadoJuego === "CUENTA") { actualizarCuentaSalida(); return; }
        if (estadoJuego !== "JUGANDO") return;
        if (avisoSalida > 0) avisoSalida--;
        actualizarDistancia();
        desplazamiento = (desplazamiento + velocidadEscenario) % CICLO_ESCENARIO;
        contadorTrafico++;
        if (contadorTrafico >= intervaloTrafico) { crearObstaculo(); contadorTrafico = 0; }
        obstaculos.forEach(obstaculo => { obstaculo.dy = velocidadTrafico; obstaculo.update(); });
        obstaculos = obstaculos.filter(obstaculo => obstaculo.y < canvas.height);
        if (keyPressed("arrowleft")) jugador.x -= VELOCIDAD_JUGADOR;
        if (keyPressed("arrowright")) jugador.x += VELOCIDAD_JUGADOR;
        jugador.x = Math.max(CARRETERA_X + 5, Math.min(jugador.x, CARRETERA_X + ANCHO_CARRETERA - jugador.width - 5));
        detectarColisiones();
        if (estadoJuego === "JUGANDO") {
            actualizarMotor();
            comprobarRecordEnJuego();
        }
    },
    render() {
        if (!["CUENTA", "JUGANDO", "PAUSA", "EXPLOSION", "GAMEOVER"].includes(estadoJuego)) return;
        dibujarCarretera();
        obstaculos.forEach(dibujarAuto);
        if (["CUENTA", "JUGANDO", "PAUSA"].includes(estadoJuego)) dibujarAuto(jugador);
        if (estadoJuego === "CUENTA" || (estadoJuego === "JUGANDO" && avisoSalida > 0)) dibujarCuentaSalida();
        if (estadoJuego === "EXPLOSION") dibujarExplosion();
    }
});

configurarInterfaz();
actualizarHUD();
loop.start();
