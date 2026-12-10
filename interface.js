// Interfaz HTML, velocímetro, clasificación y eventos de usuario.

const $ = id => document.getElementById(id);
const pantallas = ["menu", "pantallaRecords", "pantallaControles", "pantallaJuego"];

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

function configurarInterfaz() {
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
}
