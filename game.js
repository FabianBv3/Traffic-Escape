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

const $ = id => document.getElementById(id);
const pantallas = ["menu", "pantallaRecords", "pantallaControles", "pantallaJuego"];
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
let particulas = [];
let contadorExplosion = 0;
let nuevoRecord = false;
let sonidoActivado = true;
let audioContexto;
let volumen = VOLUMEN_INICIAL / 100;
let salidaAudio;
let motorAudio;
let efectosAudio = new Set();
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

function mostrarPantalla(id) {
    pantallas.forEach(pantalla => { $(pantalla).hidden = pantalla !== id; });
}

function actualizarHUD() {
    $("conductor").textContent = nombreJugador || "---";
    $("distancia").textContent = Math.floor(distancia);
    $("velocidad").textContent = velocidad;
    $("record").textContent = Records.obtenerMejorRecord();
    $("maxVelocidad").textContent = VELOCIDAD_MAXIMA;
    const progreso = Math.min(1, velocidad / VELOCIDAD_MAXIMA);
    $("arcoVelocidad").setAttribute("stroke-dasharray", `${progreso * 100} 100`);
    $("aguja").setAttribute("transform", `rotate(${-90 + progreso * 180} 90 91)`);
}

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

function dibujarRectangulo(x, y, ancho, alto, color) {
    context.fillStyle = color;
    context.fillRect(x, y, ancho, alto);
}

function dibujarCirculo(x, y, radio, color) {
    context.beginPath();
    context.arc(x, y, radio, 0, Math.PI * 2);
    context.fillStyle = color;
    context.fill();
}

// Escenario de pixel art: se dibuja una sola vez en un lienzo auxiliar.
// La textura es suave y se repite sin saltos cada CICLO_ESCENARIO píxeles.
function crearEscenario() {
    const fondo = document.createElement("canvas");
    fondo.width = canvas.width;
    fondo.height = CICLO_ESCENARIO;
    const ctx = fondo.getContext("2d");
    const alto = fondo.height;
    const izquierda = CARRETERA_X - ANCHO_BANQUETA;
    const derecha = CARRETERA_X + ANCHO_CARRETERA;

    function rect(x, y, w, h, color) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, w, h);
    }
    function forma(x, y, puntos, color, escala = 1) {
        ctx.fillStyle = color;
        ctx.beginPath();
        puntos.forEach(([px, py], i) => {
            const xx = Math.round(x + px * escala);
            const yy = Math.round(y + py * escala);
            if (i === 0) ctx.moveTo(xx, yy);
            else ctx.lineTo(xx, yy);
        });
        ctx.closePath();
        ctx.fill();
    }
    // Semilla fija: el dibujo no cambia al azar entre fotogramas.
    let semilla = 37;
    function azarVisual() {
        semilla = (Math.imul(1664525, semilla) + 1013904223) >>> 0;
        return semilla / 4294967296;
    }
    const copa = [[-12,-27],[12,-27],[12,-23],[21,-23],[21,-15],[27,-15],
        [27,11],[23,11],[23,21],[13,21],[13,27],[-12,27],[-12,23],
        [-22,23],[-22,14],[-27,14],[-27,-13],[-22,-13],[-22,-22],[-12,-22]];
    const hoja = [[-7,-12],[6,-12],[6,-9],[12,-9],[12,6],[9,6],[9,11],
        [-7,11],[-7,8],[-12,8],[-12,-6],[-7,-6]];
    function arbol(x, y, escala, variante) {
        const paletas = [
            ["#375638", "#436b41", "#52794a", "#63854e"],
            ["#3c5735", "#4c6e3c", "#5b7c46", "#6c884f"],
            ["#345442", "#426a4c", "#507b50", "#608754"]
        ];
        const p = paletas[variante % paletas.length];
        forma(x + 5, y + 7, copa, "rgba(33,50,30,.27)", escala);
        rect(x-4, y+15*escala, 8, 13*escala, "#76674c");
        forma(x, y, copa, p[0], escala);
        forma(x-2, y-3, copa, p[1], escala*.88);
        const grupos = [[-11,-9],[8,-13],[-13,8],[12,8],[0,0],[2,17]];
        grupos.forEach(([dx,dy],i) => {
            forma(x+dx*escala,y+dy*escala,hoja,p[i%3===0?3:2],escala*(i===4?1.1:.78));
        });
        forma(x-10*escala,y-13*escala,hoja,p[3],escala*.51);
        forma(x+8*escala,y-15*escala,hoja,p[3],escala*.42);
    }
    function arbusto(x,y) {
        forma(x+2,y+3,hoja,"#455d37",.92);
        forma(x-4,y,hoja,"#587a43",.75);
        forma(x+5,y-2,hoja,"#63834a",.62);
    }

    rect(0, 0, fondo.width, alto, "#5e8047");
    // Pequeñas motas de césped de bajo contraste.
    for (let i = 0; i < 290; i++) {
        const lado = i % 2 === 0;
        const x = lado ? 4 + azarVisual() * Math.max(1,izquierda-9)
            : derecha + ANCHO_BANQUETA + 4 + azarVisual() * Math.max(1,fondo.width-derecha-ANCHO_BANQUETA-9);
        const y = Math.floor(azarVisual() * alto);
        rect(Math.floor(x),y,3+Math.floor(azarVisual()*3),2,i%3===0?"#66864b":"#587a44");
    }
    rect(CARRETERA_X, 0, ANCHO_CARRETERA, alto, "#41444a");
    // Textura sutil de asfalto, sin ruido blanco ni destellos.
    for (let i=0;i<440;i++) {
        const x = CARRETERA_X + 4 + Math.floor(azarVisual() * Math.max(1,ANCHO_CARRETERA-9));
        const y = Math.floor(azarVisual()*alto);
        rect(x,y,2+Math.floor(azarVisual()*3),2,i%2?"#44474c":"#3e4147");
    }
    for (const x of [izquierda,derecha]) {
        rect(x,0,ANCHO_BANQUETA,alto,"#999b99");
        rect(x,0,2,alto,"#868986");
        rect(x+ANCHO_BANQUETA-3,0,3,alto,"#a5a6a2");
        for(let y=0;y<alto;y+=40) {
            rect(x,y,ANCHO_BANQUETA,2,"#898c89");
            rect(x+3,y+3,Math.max(1,ANCHO_BANQUETA-6),1,"#a0a29f");
        }
    }
    rect(CARRETERA_X,0,3,alto,"#36393e");
    rect(derecha-3,0,3,alto,"#36393e");
    // Las líneas conservan exactamente el contraste y separación de v6.1.
    for(let i=1;i<NUM_CARRILES;i++) {
        const x = CARRETERA_X + ANCHO_CARRIL*i;
        for(let y=0;y<alto;y+=PERIODO_LINEAS) {
            rect(x-2,y,4,LARGO_LINEAS,COLOR_LINEAS);
        }
    }
    // Seis grupos distintos por lado, repetidos de forma continua.
    for(let i=0;i<6;i++) {
        const y=60+i*120;
        const xl=40+(i%3-1)*5;
        const xr=fondo.width-40+(i%3-1)*5;
        arbol(xl,y,[.88,1,.76][i%3],i);
        arbol(xr,y+12,[.78,.94,.86][i%3],i+1);
        arbusto(xl+(i%2?13:-12),y+43);
        arbusto(xr+(i%2?-13:12),y-43);
    }
    return fondo;
}

const escenario = crearEscenario();

function dibujarCarretera() {
    const y = Math.floor(desplazamiento);
    // Dos copias contiguas cubren el lienzo sin saltos de textura.
    context.drawImage(escenario, 0, y - CICLO_ESCENARIO);
    context.drawImage(escenario, 0, y);
}

function dibujarAuto(auto) {
    const x = Math.round(auto.x);
    const y = Math.round(auto.y);
    const w = auto.width;
    const h = auto.height;

    // Dibujo pixel art en una cuadrícula base de 22 x 40.
    // El Sprite original conserva su posición y área de colisión.
    function pixel(px, py, ancho, alto, color) {
        dibujarRectangulo(x + px * w / 22, y + py * h / 40,
            ancho * w / 22, alto * h / 40, color);
    }

    function tono(color, destino, cantidad) {
        const base = parseInt(color.slice(1), 16);
        const canales = [16, 8, 0].map(shift => {
            const valor = (base >> shift) & 255;
            return Math.round(valor + (destino - valor) * cantidad);
        });
        return `rgb(${canales.join(",")})`;
    }

    const color = auto.color;
    const oscuro = tono(color, 0, .42);
    const luz = tono(color, 255, .24);
    const medio = tono(color, 0, .16);
    const borde = "#17212b";

    // Sombra y neumáticos.
    pixel(3, 3, 18, 37, "rgba(10, 15, 20, .24)");
    for (const py of [6, 28]) {
        pixel(0, py, 4, 8, "#15191e");
        pixel(18, py, 4, 8, "#15191e");
        pixel(1, py + 1, 1, 6, "#3d444a");
        pixel(20, py + 1, 1, 6, "#3d444a");
    }

    // Silueta escalonada de la carrocería deportiva.
    pixel(5, 0, 12, 40, borde);
    pixel(3, 2, 16, 36, borde);
    pixel(2, 6, 18, 29, borde);
    pixel(6, 1, 10, 38, color);
    pixel(4, 3, 14, 34, color);
    pixel(3, 7, 16, 27, color);
    pixel(3, 8, 2, 25, oscuro);
    pixel(17, 8, 2, 25, oscuro);
    pixel(5, 4, 1, 29, luz);
    pixel(16, 4, 1, 29, medio);
    pixel(7, 4, 8, 7, luz);
    pixel(7, 5, 8, 6, color);

    // Franja del jugador: solo en las partes pintadas del auto.
    if (auto === jugador) {
        pixel(10, 1, 2, 11, "#dce8ee");
        pixel(10, 20, 2, 10, "#dce8ee");
        pixel(10, 35, 2, 4, "#dce8ee");
    }

    // Parabrisas, ventanillas laterales y cristal trasero.
    pixel(6, 11, 10, 9, borde);
    pixel(7, 12, 8, 7, "#243c53");
    pixel(8, 12, 6, 2, "#688ca3");
    pixel(7, 14, 3, 3, "#4c7089");
    pixel(5, 20, 2, 10, "#283e52");
    pixel(15, 20, 2, 10, "#283e52");
    pixel(7, 30, 8, 5, borde);
    pixel(8, 31, 6, 3, "#405f78");
    pixel(8, 31, 4, 1, "#64839a");
    pixel(1, 17, 4, 2, oscuro);
    pixel(17, 17, 4, 2, oscuro);

    // Faros, tomas de aire, luces traseras y parachoques.
    pixel(4, 3, 3, 3, "#d8d5af");
    pixel(15, 3, 3, 3, "#d8d5af");
    pixel(5, 3, 2, 1, "#f0e9cf");
    pixel(15, 3, 2, 1, "#f0e9cf");
    pixel(8, 2, 6, 1, borde);
    pixel(4, 34, 3, 3, "#96333a");
    pixel(15, 34, 3, 3, "#96333a");
    pixel(5, 34, 2, 1, "#e06a62");
    pixel(15, 34, 2, 1, "#e06a62");
    pixel(6, 38, 10, 1, oscuro);
    pixel(8, 38, 2, 1, "#a1a6ad");
    pixel(12, 38, 2, 1, "#a1a6ad");
}

// Sonido sintetizado mediante Web Audio API, completamente local.
function prepararAudio() {
    if (!sonidoActivado) return;
    try {
        if (!audioContexto) {
            const Audio = window.AudioContext || window.webkitAudioContext;
            if (!Audio) return;
            audioContexto = new Audio();
            salidaAudio = audioContexto.createGain();
            salidaAudio.gain.value = volumen;
            salidaAudio.connect(audioContexto.destination);
        }
        if (audioContexto.state === "suspended") audioContexto.resume().catch(() => {});
    } catch (error) { /* El juego sigue funcionando si no hay audio. */ }
}

function audioListo() {
    return sonidoActivado && audioContexto?.state === "running" && salidaAudio;
}

function ajustarVolumen() {
    if (!salidaAudio) return;
    salidaAudio.gain.setTargetAtTime(sonidoActivado ? volumen : 0,
        audioContexto.currentTime, .025);
}

function ruido(duracion) {
    const buffer = audioContexto.createBuffer(1,
        Math.floor(audioContexto.sampleRate * duracion), audioContexto.sampleRate);
    const muestras = buffer.getChannelData(0);
    for (let i = 0; i < muestras.length; i++) muestras[i] = Math.random() * 2 - 1;
    return buffer;
}

// Motor de cuatro cilindros simulado: pulsos de combustión, cigüeñal y rodadura.
function parametrosMotor() {
    const p = Math.max(0, Math.min(1, (velocidad - VELOCIDAD_INICIAL) /
        Math.max(1, VELOCIDAD_MAXIMA - VELOCIDAD_INICIAL)));
    const rpm = 2500 + 2300 * p;
    return { p, frecuencia: rpm / 30 };
}

function iniciarMotor() {
    if (!audioListo() || motorAudio) return;
    const t = audioContexto.currentTime;
    const { p, frecuencia } = parametrosMotor();
    const mezcla = audioContexto.createGain();
    mezcla.gain.setValueAtTime(0, t);
    mezcla.gain.setTargetAtTime(.30 + .035 * p, t, .12);
    mezcla.connect(salidaAudio);

    // Forma de onda armónica cálida, sin el zumbido áspero de una onda de sierra.
    const amplitudes = [0, 1, .55, .33, .23, .14, .10, .065, .04, .025];
    const real = new Float32Array(amplitudes.length);
    const imag = new Float32Array(amplitudes.length);
    for (let i = 1; i < amplitudes.length; i++) {
        const fase = -.16 * i * i;
        real[i] = amplitudes[i] * Math.cos(fase);
        imag[i] = amplitudes[i] * Math.sin(fase);
    }
    const combustion = audioContexto.createOscillator();
    combustion.setPeriodicWave(audioContexto.createPeriodicWave(real, imag));
    combustion.frequency.value = frecuencia;
    const filtro = audioContexto.createBiquadFilter();
    filtro.type = "lowpass";
    filtro.frequency.value = 950 + 600 * p;
    filtro.Q.value = .55;
    combustion.connect(filtro).connect(mezcla);

    // El giro del cigüeñal añade cuerpo sin dominar el sonido.
    const ciguenal = audioContexto.createOscillator();
    ciguenal.type = "sine";
    ciguenal.frequency.value = frecuencia / 2;
    const nivelGrave = audioContexto.createGain();
    nivelGrave.gain.value = .19;
    ciguenal.connect(nivelGrave).connect(mezcla);

    // Un poco de aire y rodadura, sin golpes ni alertas repetitivas.
    const aire = audioContexto.createBufferSource();
    aire.buffer = ruido(3);
    aire.loop = true;
    const filtroAire = audioContexto.createBiquadFilter();
    filtroAire.type = "bandpass";
    filtroAire.frequency.value = 470 + 300 * p;
    filtroAire.Q.value = .65;
    const nivelAire = audioContexto.createGain();
    nivelAire.gain.value = .09 + .04 * p;
    aire.connect(filtroAire).connect(nivelAire).connect(mezcla);

    // Pequeña variación del régimen, para que no parezca una nota electrónica fija.
    const variacion = audioContexto.createOscillator();
    variacion.type = "sine";
    variacion.frequency.value = 2.3;
    const nivelVariacion = audioContexto.createGain();
    nivelVariacion.gain.value = 5;
    variacion.connect(nivelVariacion);
    nivelVariacion.connect(combustion.detune);
    nivelVariacion.connect(ciguenal.detune);

    const fuentes = [combustion, ciguenal, aire, variacion];
    fuentes.forEach(fuente => fuente.start(t));
    motorAudio = { combustion, ciguenal, filtro, mezcla, filtroAire, nivelAire,
        fuentes, nodos: [...fuentes, filtro, nivelGrave, filtroAire, nivelAire,
            nivelVariacion, mezcla], ultimaVelocidad: velocidad };
}

function actualizarMotor() {
    if (!audioListo()) return;
    if (!motorAudio) iniciarMotor();
    if (!motorAudio || motorAudio.ultimaVelocidad === velocidad) return;
    const t = audioContexto.currentTime;
    const { p, frecuencia } = parametrosMotor();
    // Transiciones continuas, incluso cuando el velocímetro aumenta por escalones.
    motorAudio.combustion.frequency.setTargetAtTime(frecuencia, t, .28);
    motorAudio.ciguenal.frequency.setTargetAtTime(frecuencia / 2, t, .28);
    motorAudio.filtro.frequency.setTargetAtTime(950 + 600 * p, t, .30);
    motorAudio.filtroAire.frequency.setTargetAtTime(470 + 300 * p, t, .30);
    motorAudio.nivelAire.gain.setTargetAtTime(.09 + .04 * p, t, .30);
    motorAudio.mezcla.gain.setTargetAtTime(.30 + .035 * p, t, .30);
    motorAudio.ultimaVelocidad = velocidad;
}

function detenerMotor() {
    if (!motorAudio) return;
    const motor = motorAudio;
    motorAudio = null;
    const t = audioContexto.currentTime;
    motor.mezcla.gain.cancelAndHoldAtTime(t);
    motor.mezcla.gain.setTargetAtTime(0, t, .018);
    motor.combustion.onended = () => motor.nodos.forEach(nodo => nodo.disconnect());
    motor.fuentes.forEach(fuente => fuente.stop(t + .11));
}

function registrarEfecto(fuente, ganancia) {
    efectosAudio.add(fuente);
    fuente.onended = () => {
        efectosAudio.delete(fuente);
        ganancia.disconnect();
    };
}

function detenerEfectos() {
    for (const fuente of efectosAudio) {
        try { fuente.stop(); } catch (error) { }
    }
    efectosAudio.clear();
}

function tonoAudio(frecuencia, duracion = .12, intensidad = .12, retraso = 0) {
    if (!audioListo()) return;
    const t = audioContexto.currentTime + retraso;
    const fuente = audioContexto.createOscillator();
    const ganancia = audioContexto.createGain();
    fuente.type = "sine";
    fuente.frequency.value = frecuencia;
    ganancia.gain.setValueAtTime(.0001, t);
    ganancia.gain.exponentialRampToValueAtTime(intensidad, t + .018);
    ganancia.gain.exponentialRampToValueAtTime(.0001, t + duracion);
    fuente.connect(ganancia).connect(salidaAudio);
    registrarEfecto(fuente, ganancia);
    fuente.start(t);
    fuente.stop(t + duracion + .02);
}

// Capas de ruido filtrado: golpe inicial, cuerpo grave y cola suave.
function capaChoque(duracion, intensidad, corte, ataque, retraso = 0) {
    const t = audioContexto.currentTime + retraso;
    const fuente = audioContexto.createBufferSource();
    fuente.buffer = ruido(duracion);
    const filtro = audioContexto.createBiquadFilter();
    filtro.type = "lowpass";
    filtro.frequency.setValueAtTime(corte, t);
    filtro.frequency.exponentialRampToValueAtTime(Math.max(65, corte * .28), t + duracion);
    filtro.Q.value = .45;
    const ganancia = audioContexto.createGain();
    ganancia.gain.setValueAtTime(.0001, t);
    ganancia.gain.exponentialRampToValueAtTime(intensidad, t + ataque);
    ganancia.gain.exponentialRampToValueAtTime(.0001, t + duracion);
    fuente.connect(filtro).connect(ganancia).connect(salidaAudio);
    registrarEfecto(fuente, ganancia);
    fuente.start(t);
    fuente.stop(t + duracion);
}

function sonidoChoque() {
    if (!audioListo()) return;
    const t = audioContexto.currentTime;
    // Impacto corto, estruendo y una cola de ambiente sin resonancia metálica.
    capaChoque(.14, .43, 2200, .009);
    capaChoque(.62, .68, 650, .018);
    capaChoque(.52, .18, 360, .045, .11);

    // Descenso de frecuencia para el golpe grave de la explosión.
    const grave = audioContexto.createOscillator();
    const ganancia = audioContexto.createGain();
    grave.type = "sine";
    grave.frequency.setValueAtTime(105, t);
    grave.frequency.exponentialRampToValueAtTime(42, t + .38);
    ganancia.gain.setValueAtTime(.0001, t);
    ganancia.gain.exponentialRampToValueAtTime(.27, t + .012);
    ganancia.gain.exponentialRampToValueAtTime(.0001, t + .42);
    grave.connect(ganancia).connect(salidaAudio);
    registrarEfecto(grave, ganancia);
    grave.start(t);
    grave.stop(t + .44);
}

function sonidoRecord() {
    [523.25, 659.25, 783.99, 1046.5].forEach((nota, i) =>
        tonoAudio(nota, .18, .14, i * .13));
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

function dibujarCuentaSalida() {
    const contando = estadoJuego === "CUENTA";
    context.save();
    context.fillStyle = "rgba(15, 20, 28, .82)";
    context.fillRect(canvas.width / 2 - 120, canvas.height / 2 - 66, 240, 132);
    context.textAlign = "center";
    context.fillStyle = "#aab5c6";
    context.font = "bold 19px Arial";
    context.fillText(contando ? "PREPÁRATE" : "TRAFFIC ESCAPE", canvas.width / 2, canvas.height / 2 - 25);
    context.fillStyle = "#ffcc00";
    context.font = contando ? "bold 60px Arial" : "bold 37px Arial";
    context.fillText(contando ? Math.max(1, Math.ceil(cuentaSalida / FPS)) : "¡ARRANCA!",
        canvas.width / 2, canvas.height / 2 + 39);
    context.restore();
}

function crearExplosion() {
    particulas = [];
    const centroX = jugador.x + jugador.width / 2;
    const centroY = jugador.y + jugador.height / 2;
    const colores = ["#b84b27", "#de762f", "#e69d4d", "#e5b56c"];
    for (let i = 0; i < NUM_PARTICULAS; i++) {
        const angulo = Math.random() * Math.PI * 2;
        const rapidez = 1 + Math.random() * 7;
        particulas.push(Sprite({ x: centroX, y: centroY, dx: Math.cos(angulo) * rapidez, dy: Math.sin(angulo) * rapidez, radio: 3 + Math.random() * 9, humo: i < 18, color: colores[Math.floor(Math.random() * colores.length)] }));
    }
    contadorExplosion = 0;
    estadoJuego = "EXPLOSION";
    $("btnPausa").disabled = true;
    detenerMotor();
    detenerEfectos();
    sonidoChoque();
}

function actualizarExplosion() {
    contadorExplosion++;
    particulas.forEach(particula => {
        particula.update();
        particula.dx *= .96;
        particula.dy *= .96;
        particula.radio *= particula.humo ? 1.018 : .96;
    });
    if (contadorExplosion >= DURACION_EXPLOSION) mostrarFin();
}

function dibujarExplosion() {
    const progreso = contadorExplosion / DURACION_EXPLOSION;
    context.save();
    // Humo primero, sin destellos de pantalla ni vibración de cámara.
    context.globalAlpha = Math.max(0, .55 * (1 - progreso));
    particulas.filter(p => p.humo).forEach((p,i) => {
        const r = p.radio;
        dibujarRectangulo(p.x-r,p.y-r*.65,r*2,r*1.3,i%2 ? "#5a5753" : "#79746b");
        dibujarRectangulo(p.x-r*.65,p.y-r,r*1.3,r*2,"#66615c");
    });
    context.globalAlpha = Math.max(0, .85 * (1 - progreso));
    particulas.filter(p => !p.humo).forEach(p => {
        const r = p.radio;
        dibujarRectangulo(p.x-r,p.y-r*.5,r*2,r,p.color);
        dibujarRectangulo(p.x-r*.5,p.y-r,r,r*2,p.color);
    });
    context.restore();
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

function dibujarRanking(id) {
    const lista = $(id);
    const records = Records.obtenerRecords();
    lista.replaceChildren();
    for (let i = 0; i < 5; i++) {
        const li = document.createElement("li");
        const datos = [i === 0 ? "🏆" : `${i + 1}.`, records[i]?.nombre || "Disponible", records[i] ? `${records[i].distancia} m` : "---"];
        datos.forEach(dato => {
            const span = document.createElement("span");
            span.textContent = dato;
            li.appendChild(span);
        });
        lista.appendChild(li);
    }
}

function mostrarFin() {
    estadoJuego = "GAMEOVER";
    if (nuevoRecord && !recordAnunciado) { recordAnunciado = true; sonidoRecord(); }
    $("conductorFinal").textContent = `Conductor: ${nombreJugador}`;
    $("distanciaFinal").textContent = Math.floor(distancia);
    $("velocidadFinal").textContent = velocidad;
    $("nuevoRecord").hidden = !nuevoRecord;
    $("avisoFinal").hidden = Records.almacenamientoDisponible();
    dibujarRanking("listaFinal");
    $("panelFin").hidden = false;
    $("btnReintentar").focus();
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

$("formJugador").addEventListener("submit", evento => {
    evento.preventDefault();
    nombreJugador = $("nombre").value.trim().slice(0, 16);
    if (!nombreJugador) { $("nombre").focus(); return; }
    reiniciarJuego();
});
$("btnRecords").addEventListener("click", () => {
    estadoJuego = "RECORDS";
    dibujarRanking("listaRecords");
    $("avisoRecords").hidden = Records.almacenamientoDisponible();
    mostrarPantalla("pantallaRecords");
});
$("btnControles").addEventListener("click", () => { estadoJuego = "CONTROLES"; mostrarPantalla("pantallaControles"); });
$("volverRecords").addEventListener("click", volverMenu);
$("volverControles").addEventListener("click", volverMenu);
$("btnPausa").addEventListener("click", pausarJuego);
$("btnContinuar").addEventListener("click", continuarJuego);
$("btnReiniciar").addEventListener("click", reiniciarJuego);
$("btnReintentar").addEventListener("click", reiniciarJuego);
$("btnSalir").addEventListener("click", volverMenu);
$("btnMenuFin").addEventListener("click", volverMenu);
$("btnSonido").addEventListener("click", () => {
    sonidoActivado = !sonidoActivado;
    $("btnSonido").textContent = `SONIDO: ${sonidoActivado ? "ACTIVADO" : "DESACTIVADO"}`;
    $("btnSonido").setAttribute("aria-pressed", String(sonidoActivado));
    if (sonidoActivado) prepararAudio();
    else { detenerMotor(); detenerEfectos(); }
    ajustarVolumen();
});
$("volumenAudio").value = VOLUMEN_INICIAL;
$("volumenAudio").addEventListener("input", evento => {
    volumen = Number(evento.target.value) / 100;
    $("valorVolumen").textContent = evento.target.value + "%";
    ajustarVolumen();
});

document.addEventListener("keydown", evento => {
    const tecla = evento.key.toLowerCase();
    if (["JUGANDO", "CUENTA"].includes(estadoJuego) && ["arrowleft", "arrowright"].includes(tecla)) evento.preventDefault();
    if (evento.repeat || evento.ctrlKey || evento.altKey || evento.metaKey) return;
    if (["JUGANDO", "CUENTA", "PAUSA"].includes(estadoJuego) && (tecla === "p" || tecla === "escape")) {
        evento.preventDefault();
        if (estadoJuego === "PAUSA") continuarJuego();
        else pausarJuego();
    } else if (estadoJuego === "GAMEOVER") {
        if (tecla === "r" || (tecla === "enter" && evento.target.tagName !== "BUTTON")) {
            evento.preventDefault();
            reiniciarJuego();
        } else if (tecla === "n") {
            evento.preventDefault();
            volverMenu();
        }
    }
});
window.addEventListener("blur", pausarJuego);
document.addEventListener("visibilitychange", () => { if (document.hidden) pausarJuego(); });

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
actualizarHUD();
loop.start();
