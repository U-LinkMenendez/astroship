const DomiciliosPande = (() => {
  const base = new URL("../domicilios/", document.currentScript.src);
  const cache = new Map();
  const tipoVial = /^(?:(?:av(?:enida)?|calle|c|priv(?:ada)?|callejon|carretera|diagonal|boulevard|blvd) )+/;

  function clave(texto) {
    return String(texto || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .replace(/(\d) +([a-wz])\b/g, "$1$2");
  }

  function contiene(texto, palabras) {
    return Boolean(palabras) && ` ${texto} `.includes(` ${palabras} `);
  }

  function cargar(archivo) {
    if (!cache.has(archivo)) {
      const controller = new AbortController();
      const espera = setTimeout(() => controller.abort(), 10000);
      const resultado = fetch(new URL(archivo, base), { signal: controller.signal })
        .then(res => {
          if (!res.ok) throw new Error("No se pudo consultar la cartografía");
          return res.json();
        })
        .catch(error => {
          cache.delete(archivo);
          throw error;
        })
        .finally(() => clearTimeout(espera));
      cache.set(archivo, resultado);
    }
    return cache.get(archivo);
  }

  function extraerZona(direccion) {
    const coincidencia = direccion.match(
      /\b(?:col(?:onia)?|fracc(?:ionamiento)?|barrio)\.?\s+([^,;\n]+)/i
    );
    return clave(coincidencia?.[1].split(/\b(?:c\.?\s*p\.?|m[eé]rida|yucat[aá]n|\d{5})\b/i)[0])
      .replace(/\bnte\b/g, "norte");
  }

  function compararGrupo(grupo, datos) {
    const [via, zona, postal, localidad, entrada, salida, puntos] = grupo;
    if (datos.postal && datos.postal !== postal) return [];

    const zonaClave = clave(zona);
    if (datos.zona && !contiene(zonaClave, datos.zona) && !contiene(datos.zona, zonaClave)) return [];

    const ref1 = clave(entrada);
    const ref2 = clave(salida);
    const cruces = Number(contiene(datos.entre, ref1)) + Number(contiene(datos.entre, ref2));
    const contexto = (contiene(datos.resto, zonaClave) ? 20 : 0) +
      cruces * 10 + (contiene(datos.resto, clave(localidad)) ? 3 : 0);
    const numeroBuscado = datos.numero;
    let opciones = puntos.filter(([numero]) => numeroBuscado && clave(numero) === numeroBuscado);
    const exacta = opciones.length > 0;
    if (!exacta) {
      const referencia = Number(numeroBuscado.match(/^\d+/)?.[0]);
      let menorDistancia = Infinity;
      let cercano = puntos[Math.floor(puntos.length / 2)];
      for (const punto of puntos) {
        const distancia = Math.abs(Number(punto[0].match(/^\d+/)?.[0]) - referencia);
        if (distancia < menorDistancia) {
          menorDistancia = distancia;
          cercano = punto;
        }
      }
      opciones = [cercano];
    }

    const interseccion = entrada && salida ? `entre ${entrada} y ${salida}` : "";
    return opciones.map(([numero, lat, lng]) => ({
      lat,
      lng,
      exacta,
      contexto,
      etiqueta: [
        exacta ? `${via} #${numero}` : via,
        zona,
        interseccion,
        [localidad, postal && `CP ${postal}`].filter(Boolean).join(" ")
      ].filter(Boolean).join(" · "),
      aproximada: !exacta
    }));
  }

  async function buscar(direccion) {
    const texto = String(direccion || "").trim();
    const sinTipo = clave(texto).replace(tipoVial, "");
    if (!sinTipo) return [];

    const primeraLinea = texto.split(/[,;\n]/)[0];
    const numeroSeparado = primeraLinea.match(/(?:#|\b(?:n[uú]m(?:ero)?|no)\.?)\s*(\d+(?:-?[a-z])?)\b/i);
    const consultaCalle = numeroSeparado
      ? clave(primeraLinea.slice(0, numeroSeparado.index)).replace(tipoVial, "")
      : sinTipo;
    const indice = await cargar("indice-2023.json");
    // La coincidencia más larga distingue, por ejemplo, la calle 60 de la 60 Norte.
    const nombre = Object.keys(indice)
      .filter(via => via && (consultaCalle === via || consultaCalle.startsWith(via + " ")))
      .sort((a, b) => b.length - a.length)[0];
    if (!nombre) return [];

    const resto = sinTipo.slice(nombre.length).trim();
    const numero = clave(numeroSeparado?.[1] || resto.match(/^\d{1,4}[a-z]?\b/)?.[0]);
    const postal = resto.match(/\b97\d{3}\b/)?.[0];
    const entre = resto.match(/\b(?:entre|por|x)\s+((?:calle )?\d+[a-z]?\s+y\s+(?:calle )?\d+[a-z]?)/)?.[1] || "";

    const calles = await cargar(`calles-2023-${indice[nombre]}.json`);
    const datos = { resto: resto.replace(/\bnte\b/g, "norte"), numero, postal, entre, zona: extraerZona(texto) };
    const candidatos = (calles[nombre] || [])
      .flatMap(grupo => compararGrupo(grupo, datos));
    if (!candidatos.length) return [];

    const contextoMaximo = Math.max(...candidatos.map(lugar => lugar.contexto));
    const zonaCorrecta = candidatos.filter(item => item.contexto >= contextoMaximo - 2);
    const hayExacta = zonaCorrecta.some(item => item.exacta);

    const vistas = new Set();
    return zonaCorrecta
      .filter(item => item.exacta === hayExacta)
      .sort((a, b) => b.contexto - a.contexto)
      .filter(item => {
        const celda = `${item.lat.toFixed(4)},${item.lng.toFixed(4)}`;
        if (vistas.has(celda)) return false;
        vistas.add(celda);
        return true;
      })
      .slice(0, 5);
  }

  return { buscar };
})();
