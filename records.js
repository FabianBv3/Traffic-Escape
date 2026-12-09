
const Records = (() => {

    const CLAVE = "traffic_escape_records";
    const MAX_RECORDS = 5;

    let tabla = [];
    let disponible = true;

    try {

        const datos = JSON.parse(
            localStorage.getItem(CLAVE) || "[]"
        );

        if (Array.isArray(datos)) {
            tabla = datos.filter(dato =>
                dato &&
                typeof dato.nombre === "string" &&
                Number.isFinite(dato.distancia) &&
                dato.distancia >= 0
            );

            tabla.sort((a, b) => b.distancia - a.distancia);
            tabla = tabla.slice(0, MAX_RECORDS);
        }

    } catch (error) {

        disponible = false;
    }

    function obtenerRecords() {

        return tabla.map(record => ({ ...record }));
    }

    function obtenerMejorRecord() {

        return tabla.length > 0
            ? tabla[0].distancia
            : 0;
    }

    function guardarRecord(nombre, distancia) {

        nombre = nombre.trim().slice(0, 16) || "Invitado";
        distancia = Math.floor(distancia);

        const recordAnterior = obtenerMejorRecord();

        const existente = tabla.find(record =>
            record.nombre.toLowerCase() === nombre.toLowerCase()
        );

        if (existente) {

            if (distancia > existente.distancia) {
                existente.distancia = distancia;
            }

        } else {

            tabla.push({
                nombre: nombre,
                distancia: distancia
            });
        }

        tabla.sort((a, b) => b.distancia - a.distancia);

        tabla = tabla.slice(0, MAX_RECORDS);

        try {

            localStorage.setItem(
                CLAVE,
                JSON.stringify(tabla)
            );

            disponible = true;

        } catch (error) {

            disponible = false;
        }

        return distancia > recordAnterior;
    }

    function almacenamientoDisponible() {

        return disponible;
    }

    return {
        obtenerRecords,
        obtenerMejorRecord,
        guardarRecord,
        almacenamientoDisponible
    };

})();
