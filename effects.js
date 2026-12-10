// Partículas de la explosión.

let particulas = [];
let contadorExplosion = 0;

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
