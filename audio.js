// Motor y efectos sonoros locales mediante Web Audio API.

let audioContexto;

let salidaAudio;
let motorAudio;
let efectosAudio = new Set();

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
