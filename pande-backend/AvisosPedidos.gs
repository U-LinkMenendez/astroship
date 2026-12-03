const PANDE_AVISOS = Object.freeze({
  hoja: "Dispositivos_Push",
  encabezado: "Avisos_Push",
  propiedadColumna: "PANDE_PUSH_COLUMNA_PEDIDOS",
  propiedadClave: "PANDE_PUSH_CLAVE_PRIVADA",
  columnas: ["ID", "Usuario", "Rol", "Sucursal", "Endpoint", "P256DH", "Auth", "Alta", "Revisión"],
  origen: "https://pande.vinculo.lat",
  vigenciaMs: 15 * 60 * 1000,
  folio: /^P-\d{8}-\d{5}$/
});

// Ejecutar desde el editor con la cuenta propietaria. Reutiliza la clave y el disparador.
function prepararAvisosPedidos() {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const propiedades = PropertiesService.getScriptProperties();
    if (!propiedades.getProperty(PANDE_AVISOS.propiedadClave)) {
      propiedades.setProperty(PANDE_AVISOS.propiedadClave, codificarAvisos_(claveNuevaAvisos_()));
    }
    clavesAvisos_();
    let dispositivos = SS.getSheetByName(PANDE_AVISOS.hoja);
    if (!dispositivos) dispositivos = SS.insertSheet(PANDE_AVISOS.hoja);
    const encabezados = dispositivos.getRange(1, 1, 1, PANDE_AVISOS.columnas.length);
    if (dispositivos.getLastRow() === 0) encabezados.setValues([PANDE_AVISOS.columnas]);
    if (encabezados.getValues()[0].join("|") !== PANDE_AVISOS.columnas.join("|")) {
      throw new Error("Revisa los encabezados de Dispositivos_Push");
    }
    const pedidos = SH_PED();
    const ultima = pedidos.getLastColumn();
    const encabezado = pedidos.getRange(2, 1, 1, ultima).getValues()[0];
    let columna = encabezado.indexOf(PANDE_AVISOS.encabezado) + 1;
    if (!columna) {
      columna = Math.max(45, ultima + 1);
      const capacidad = pedidos.getMaxColumns();
      if (columna > capacidad) pedidos.insertColumnsAfter(capacidad, columna - capacidad);
      pedidos.getRange(2, columna).setValue(PANDE_AVISOS.encabezado);
    }
    if (columna < 45) throw new Error("La columna de avisos ocupa un campo de pedido");
    if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === "despacharAvisosPedidos")) {
      ScriptApp.newTrigger("despacharAvisosPedidos").timeBased().everyMinutes(1).create();
    }
    SpreadsheetApp.flush();
    propiedades.setProperty(PANDE_AVISOS.propiedadColumna, String(columna));
    console.log("AVISOS_PANDE_PREPARADOS");
  } finally {
    lock.releaseLock();
  }
}

function columnaAvisosPedidos_(hoja) {
  const columna = Number(PropertiesService.getScriptProperties().getProperty(PANDE_AVISOS.propiedadColumna));
  if (!Number.isInteger(columna) || columna < 45 || columna > hoja.getLastColumn()) return 0;
  if (hoja.getRange(2, columna).getValue() !== PANDE_AVISOS.encabezado) return 0;
  return columna;
}

function marcarPedidoParaAviso_(hoja, valores) {
  const columna = columnaAvisosPedidos_(hoja);
  if (!columna) return;
  valores[columna - 1] = "Pendiente";
  // Sheets espera valores también para las celdas intermedias.
  for (let i = 0; i < valores.length; i++) {
    if (valores[i] === undefined) valores[i] = "";
  }
}

function bytesFirmadosAvisos_(bytes) {
  return Array.from(bytes, valor => valor > 127 ? valor - 256 : valor);
}

function codificarAvisos_(bytes) {
  return Utilities.base64EncodeWebSafe(bytesFirmadosAvisos_(bytes)).replace(/=+$/, "");
}

function decodificarAvisos_(texto) {
  return new Uint8Array(Utilities.base64DecodeWebSafe(texto.padEnd(Math.ceil(texto.length / 4) * 4, "=")));
}

function textoAvisos_(texto) {
  return new Uint8Array(Utilities.newBlob(texto).getBytes());
}

function digestAvisos_(texto) {
  return new Uint8Array(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, texto, Utilities.Charset.UTF_8));
}

function aleatorioAvisos_(proposito) {
  return digestAvisos_([proposito, Utilities.getUuid(), Utilities.getUuid(), Utilities.getUuid()].join(":"));
}

function claveNuevaAvisos_() {
  let clave;
  do {
    clave = aleatorioAvisos_("p256");
  } while (!PandePushCrypto.claveValida(clave));
  return clave;
}

function clavesAvisos_() {
  const valor = PropertiesService.getScriptProperties().getProperty(PANDE_AVISOS.propiedadClave);
  const privada = decodificarAvisos_(valor || "");
  if (!PandePushCrypto.claveValida(privada)) throw new Error("Clave de avisos inválida");
  return { privada, publica: codificarAvisos_(PandePushCrypto.clavePublica(privada)) };
}

function origenServicioPush_(endpoint) {
  // Dominios y rutas de los servicios push de Chrome, Firefox y Safari.
  // El endpoint se guarda como dato y se vuelve a validar en cada envío.
  if (typeof endpoint !== "string" || endpoint.length > 1500) return "";
  const servicio = endpoint.match(/^https:\/\/(fcm\.googleapis\.com)\/(?:fcm\/send|wp)\/[a-zA-Z0-9_.~:\-=]+$/) ||
    endpoint.match(/^https:\/\/(updates\.push\.services\.mozilla\.com)\/wpush\/v[12]\/[a-zA-Z0-9_.~:\-=]+$/) ||
    endpoint.match(/^https:\/\/(web\.push\.apple\.com)\/[a-zA-Z0-9_.~:\-=]+$/);
  return servicio ? "https://" + servicio[1] : "";
}

function idDispositivoAvisos_(endpoint) {
  return origenServicioPush_(endpoint) ? codificarAvisos_(digestAvisos_(endpoint)) : "";
}

function permisosAvisos_() {
  const permisos = new Map();
  const agregar = (id, rol, tienda, revision) => {
    permisos.set(String(id), { rol, tienda: String(tienda || ""), revision: codificarAvisos_(digestAvisos_("pande-push:" + revision)) });
  };
  const master = getConfig(REGISTRO_CLAVE_MASTER);
  const seguridad = getConfig("Token Seguridad Script");
  if (master || seguridad) agregar("MASTER", "master", "", master + ":" + seguridad);
  const anteriores = [
    ["LEGACY-DZITYA", "DZITYA", "Token Admin Dzitya"],
    ["LEGACY-LAVIN", "LAVIN", "Token Admin Lavin"],
    ["LEGACY-EMPLEADAS", "LAVIN", "Token Admin Empleadas"]
  ];
  for (const [id, tienda, nombre] of anteriores) {
    const acceso = getConfig(nombre);
    if (acceso) agregar(id, "tienda", tienda, acceso);
  }
  const usuarios = SH_USU();
  if (usuarios) {
    for (const fila of usuarios.getDataRange().getValues().slice(1)) {
      if (fila[0] && safeBoolean(fila[7])) {
        const rol = String(fila[6] || "tienda").toLowerCase();
        if (rol === "tienda" || rol === "master") agregar(fila[0], rol, rol === "tienda" ? fila[4] : "", fila[2]);
      }
    }
  }
  return permisos;
}

function leerDispositivosAvisos_(hoja) {
  const cantidad = hoja.getLastRow() - 1;
  if (cantidad < 1) return [];
  return hoja.getRange(2, 1, cantidad, PANDE_AVISOS.columnas.length).getValues()
    .map(([id, usuario, rol, tienda, endpoint, p256dh, auth, alta, revision], indice) => ({
      fila: indice + 2, id, usuario, rol, tienda, endpoint, p256dh, auth, alta, revision
    })).filter(dispositivo => dispositivo.id);
}

function dispositivoVigenteAvisos_(dispositivo, permiso) {
  return permiso && dispositivo.rol === permiso.rol && dispositivo.tienda === permiso.tienda &&
    dispositivo.revision === permiso.revision && dispositivo.id === idDispositivoAvisos_(dispositivo.endpoint);
}

function limpiarDispositivoAvisos_(hoja, dispositivo) {
  if (dispositivo) hoja.getRange(dispositivo.fila, 1, 1, PANDE_AVISOS.columnas.length).clearContent();
}

function operarAvisosPedidos_(body) {
  try {
    const sesion = obtenerSesionAdmin(body.token);
    const rol = body.panel === "master" ? "master" : body.panel === "admin" ? "tienda" : "";
    if (!sesion.ok || !rol || sesion.rol !== rol) return err("Ingresa con el acceso de este panel");
    if (body.operacion === "pedido") {
      const folio = body.folio;
      const fila = typeof folio === "string" && PANDE_AVISOS.folio.test(folio) ? buscarFilaPedido(folio) : null;
      if (fila) {
        const pedido = datosPedidoDesdeFila_(SH_PED().getRange(fila, 1, 1, 39).getValues()[0]);
        if (pedido.id_pedido === folio && (rol === "master" ||
            (pedido.id_tienda && pedido.id_tienda === sesion.id_tienda))) return ok({ pedido });
      }
      return err("El pedido no está disponible con este acceso");
    }

    const hoja = SS.getSheetByName(PANDE_AVISOS.hoja);
    if (!hoja || !columnaAvisosPedidos_(SH_PED())) return err("Los avisos de pedidos aún no están disponibles");
    const permiso = permisosAvisos_().get(String(sesion.id_usuario));
    if (!permiso || permiso.rol !== rol || (rol === "tienda" && permiso.tienda !== sesion.id_tienda)) {
      return err("Vuelve a iniciar sesión en este panel");
    }
    const { publica, privada } = clavesAvisos_();
    const endpoint = body.suscripcion?.endpoint || body.endpoint;
    const id = idDispositivoAvisos_(endpoint);
    const buscar = () => id && leerDispositivosAvisos_(hoja).find(d => d.id === id);
    const pertenece = d => d && d.usuario === sesion.id_usuario && dispositivoVigenteAvisos_(d, permiso);
    if (body.operacion === "estado") return ok({ clavePublica: publica, activo: Boolean(pertenece(buscar())) });
    if (!id) return err("Activa los avisos desde Chrome en este dispositivo");

    if (body.operacion === "prueba") {
      const dispositivo = buscar();
      if (!pertenece(dispositivo)) return err("Activa los avisos en este dispositivo");
      const cache = CacheService.getScriptCache();
      const llave = "pande-prueba:" + id;
      if (cache.get(llave)) return err("Espera un minuto para enviar otra prueba");
      cache.put(llave, "1", 60);
      const reciente = leerPedidos(null, ["Nuevo", "Confirmado", "Listo", "En camino"])
        .reverse().find(p => PANDE_AVISOS.folio.test(p.id_pedido) && (rol === "master" || p.id_tienda === permiso.tienda));
      const mensaje = {
        prueba: true,
        sucursal: reciente?.nombre_tienda || sesion.nombre_tienda || "Pandé",
        folio: reciente?.id_pedido
      };
      const { url, ...parametros } = construirEnvioAvisos_(dispositivo, mensaje, { publica, privada });
      const codigo = UrlFetchApp.fetch(url, parametros).getResponseCode();
      if (codigo < 200 || codigo >= 300) return err("El servicio de avisos no aceptó la prueba");
      return ok();
    }

    const lock = LockService.getScriptLock();
    if (!lock.tryLock(5000)) return err("Intenta de nuevo en un momento");
    try {
      const actual = buscar();
      if (body.operacion === "desactivar") {
        if (pertenece(actual)) limpiarDispositivoAvisos_(hoja, actual);
        SpreadsheetApp.flush();
        return ok();
      }
      if (body.operacion !== "activar") return err("Operación de avisos inválida");
      const p256dh = body.suscripcion?.keys?.p256dh;
      const auth = body.suscripcion?.keys?.auth;
      if (typeof p256dh !== "string" || !/^[\w-]{87}$/.test(p256dh) ||
          !PandePushCrypto.publicaValida(decodificarAvisos_(p256dh)) ||
          typeof auth !== "string" || !/^[\w-]{22}$/.test(auth)) {
        return err("No se pudo registrar este dispositivo");
      }
      const alta = pertenece(actual) ? actual.alta : Date.now();
      hoja.getRange(actual ? actual.fila : hoja.getLastRow() + 1, 1, 1, PANDE_AVISOS.columnas.length)
        .setValues([[id, sesion.id_usuario, rol, permiso.tienda, endpoint, p256dh, auth, alta, permiso.revision]]);
      SpreadsheetApp.flush();
      return ok();
    } finally {
      lock.releaseLock();
    }
  } catch (_) {
    console.warn("No se completó la operación de avisos de Pandé");
    return err("No se pudo completar la operación de avisos. Intenta de nuevo.");
  }
}

function construirEnvioAvisos_(dispositivo, mensaje, claves) {
  const aud = origenServicioPush_(dispositivo.endpoint);
  if (!aud) throw new Error("Servicio push inválido");
  const header = codificarAvisos_(textoAvisos_(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = codificarAvisos_(textoAvisos_(JSON.stringify({
    aud, exp: Math.floor(Date.now() / 1000) + 3600, sub: PANDE_AVISOS.origen + "/pande/"
  })));
  const firma = PandePushCrypto.firmaJwt(textoAvisos_(header + "." + claims), claves.privada);
  const token = header + "." + claims + "." + codificarAvisos_(firma);
  const payload = PandePushCrypto.cifrarMensaje(
    textoAvisos_(JSON.stringify(mensaje)),
    decodificarAvisos_(dispositivo.p256dh),
    decodificarAvisos_(dispositivo.auth),
    claveNuevaAvisos_(),
    aleatorioAvisos_("sal").slice(0, 16)
  );
  return {
    url: dispositivo.endpoint,
    method: "post",
    contentType: "application/octet-stream",
    payload: bytesFirmadosAvisos_(payload),
    headers: {
      Authorization: "vapid t=" + token + ", k=" + claves.publica,
      "Content-Encoding": "aes128gcm",
      TTL: "900",
      Urgency: "high",
      Topic: codificarAvisos_(digestAvisos_(mensaje.folio || "prueba")).slice(0, 32)
    },
    followRedirects: false,
    muteHttpExceptions: true
  };
}

function reservarAvisosPedidos_() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return [];
  try {
    const pedidos = SH_PED();
    const columna = columnaAvisosPedidos_(pedidos);
    const cantidad = pedidos.getLastRow() - DATA_ROW + 1;
    if (!columna || cantidad < 1) return [];
    const dispositivos = SS.getSheetByName(PANDE_AVISOS.hoja);
    if (!dispositivos) return [];
    const marcas = pedidos.getRange(DATA_ROW, columna, cantidad, 1).getValues();
    const ahora = Date.now();
    const pendientes = [];
    for (const [indice, [marca]] of marcas.entries()) {
      if (marca === "Pendiente") pendientes.push({ fila: DATA_ROW + indice });
      else if (typeof marca === "string" && marca.startsWith("{")) {
        const estado = JSON.parse(marca);
        if (estado.reintentar <= ahora) pendientes.push({ fila: DATA_ROW + indice, estado });
      }
    }
    if (!pendientes.length) return [];
    const permisos = permisosAvisos_();
    const vigentes = leerDispositivosAvisos_(dispositivos).filter(d => dispositivoVigenteAvisos_(d, permisos.get(d.usuario)));
    const tiendas = new Map(leerTiendas().map(tienda => [tienda.id_tienda, tienda.nombre]));
    const porId = new Map(vigentes.map(d => [d.id, d]));
    const trabajos = [];
    let cupo = 24;
    for (const { fila, estado } of pendientes.slice(0, 24)) {
      const datos = pedidos.getRange(fila, 1, 1, 26).getValues()[0];
      const fecha = Number(new Date(datos[1]));
      const sucursal = tiendas.get(datos[24]);
      const celda = pedidos.getRange(fila, columna);
      if (!PANDE_AVISOS.folio.test(datos[0]) || !sucursal || !Number.isFinite(fecha) || ahora - fecha > PANDE_AVISOS.vigenciaMs ||
          !["Nuevo", "Confirmado", "Listo", "En camino"].includes(datos[14])) {
        celda.setValue("Omitido");
        continue;
      }
      const enCola = estado?.enCola ?? Object.fromEntries(vigentes.filter(d =>
        d.alta <= fecha && (d.rol === "master" || d.tienda === datos[24])
      ).map(d => [d.id, 0]));
      for (const id of Object.keys(enCola)) {
        const d = porId.get(id);
        if (!d || d.alta > fecha || (d.rol !== "master" && d.tienda !== datos[24])) delete enCola[id];
      }
      const ids = Object.keys(enCola).sort((a, b) => enCola[a] - enCola[b]);
      if (!ids.length) {
        celda.setValue("Cerrado");
        continue;
      }
      const dispositivosElegidos = ids.slice(0, cupo).map(id => porId.get(id));
      const reserva = Utilities.getUuid();
      celda.setValue(JSON.stringify({ enCola, reserva, reintentar: ahora + 2 * 60000 }));
      trabajos.push({ folio: datos[0], sucursal, enCola, reserva, dispositivos: dispositivosElegidos });
      cupo -= dispositivosElegidos.length;
      if (cupo === 0) break;
    }
    SpreadsheetApp.flush();
    return trabajos;
  } finally {
    lock.releaseLock();
  }
}

function cerrarEnviosAvisos_(trabajos) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    const pedidos = SH_PED();
    const columna = columnaAvisosPedidos_(pedidos);
    if (!columna) return;
    const hoja = SS.getSheetByName(PANDE_AVISOS.hoja);
    const eliminar = new Map();
    for (const { folio, reserva, enCola, dispositivos, codigos } of trabajos) {
      const fila = buscarFilaPedido(folio);
      if (!fila) continue;
      const celda = pedidos.getRange(fila, columna);
      const valor = celda.getValue();
      if (typeof valor !== "string" || !valor.startsWith("{") || JSON.parse(valor).reserva !== reserva) continue;
      for (const [indice, d] of dispositivos.entries()) {
        const codigo = codigos[indice];
        if (codigo === 404 || codigo === 410) eliminar.set(d.id, d);
        const reintentar = !codigo || codigo === 408 || codigo === 429 || codigo >= 500;
        if (reintentar && enCola[d.id] < 4) enCola[d.id]++;
        else delete enCola[d.id];
      }
      celda.setValue(Object.keys(enCola).length
        ? JSON.stringify({ enCola, reintentar: Date.now() + 30000 })
        : "Cerrado");
    }
    if (hoja && eliminar.size) {
      for (const actual of leerDispositivosAvisos_(hoja)) {
        const anterior = eliminar.get(actual.id);
        if (anterior && actual.revision === anterior.revision && actual.alta === anterior.alta &&
            actual.p256dh === anterior.p256dh && actual.auth === anterior.auth) limpiarDispositivoAvisos_(hoja, actual);
      }
    }
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

function despacharAvisosPedidos() {
  const trabajos = reservarAvisosPedidos_();
  if (!trabajos.length) return;
  const claves = clavesAvisos_();
  const solicitudes = [];
  for (const trabajo of trabajos) {
    trabajo.codigos = [];
    for (const [indice, dispositivo] of trabajo.dispositivos.entries()) {
      try {
        solicitudes.push({
          trabajo, indice,
          envio: construirEnvioAvisos_(dispositivo, { folio: trabajo.folio, sucursal: trabajo.sucursal }, claves)
        });
      } catch (_) {
        trabajo.codigos[indice] = 400;
      }
    }
  }
  try {
    if (solicitudes.length) {
      const resultados = UrlFetchApp.fetchAll(solicitudes.map(s => s.envio));
      for (const [indice, { trabajo, indice: destino }] of solicitudes.entries()) {
        trabajo.codigos[destino] = resultados[indice].getResponseCode();
      }
    }
  } catch (_) {
    console.warn("El servicio push de Pandé se volverá a intentar");
  } finally {
    cerrarEnviosAvisos_(trabajos);
  }
}
