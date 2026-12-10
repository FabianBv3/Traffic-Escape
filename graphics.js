// Gráficos Canvas: escenario, vehículos y cuenta de salida.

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
