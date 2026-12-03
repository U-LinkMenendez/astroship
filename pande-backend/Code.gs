// ============================================================
//  PANDÉ REPOSTERÍA — Apps Script Web App
//  Backend central del ecosistema
//  HTML ↔ Apps Script ↔ Google Sheets ↔ Kommo
// ============================================================

// ════════════════════════════════════════════════════════════
// CONFIG GENERAL
// ════════════════════════════════════════════════════════════

const SS = SpreadsheetApp.getActiveSpreadsheet();

const SH_CLI = () => SS.getSheetByName("Clientes");
const SH_PED = () => SS.getSheetByName("Pedidos");
const SH_CAT = () => SS.getSheetByName("Catalogo");
const SH_CFG = () => SS.getSheetByName("Config");
const SH_LOG = () => SS.getSheetByName("Logs");
const SH_TIE = () => SS.getSheetByName("Tiendas");
const SH_INV = () => SS.getSheetByName("Inventario");
const SH_USU = () => SS.getSheetByName("Usuarios");
const SH_APE = () => SS.getSheetByName("Aperturas_Diarias");
const SH_REV = () => SS.getSheetByName("Revisiones_Inventario");
const SH_INC = () => SS.getSheetByName("Incidencias_Inventario");
const SH_REP = () => SS.getSheetByName("Reporte_Mensual");
const SH_AVI = () => SS.getSheetByName("Avisos_Reposicion");

const DATA_ROW = 4;
const TZ = "America/Merida";

// Seguridad básica frontend
const FRONTEND_KEY = "PANDE_PUBLIC_2026";

// ════════════════════════════════════════════════════════════
// RESPUESTAS
// ════════════════════════════════════════════════════════════

function json(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function ok(data = {}) {
  return json({
    ok: true,
    timestamp: new Date().toISOString(),
    ...data
  });
}

function err(message, extra = {}) {
  return json({
    ok: false,
    error: message,
    timestamp: new Date().toISOString(),
    ...extra
  });
}

// ════════════════════════════════════════════════════════════
// HELPERS GENERALES
// ════════════════════════════════════════════════════════════

function normalizePhone(phone) {
  const texto = String(phone ?? "").normalize("NFKC").trim();
  if (!/^\+?[\d\s().-]+$/.test(texto)) return "";

  let telefono = texto.replace(/[\s().-]/g, "").replace(/^00/, "+");
  if (/^\d{10}$/.test(telefono)) telefono = "52" + telefono;
  else if (/^\d{1,9}$/.test(telefono)) return "";

  telefono = telefono.replace(/^\+/, "").replace(/^521(\d{10})$/, "52$1");
  if (!/^[1-9]\d{6,14}$/.test(telefono)) return "";
  if (telefono.startsWith("52") && telefono.length !== 12) return "";
  if (telefono.startsWith("1") && telefono.length !== 11) return "";

  return "+" + telefono;
}

function nowISO() {
  return new Date().toISOString();
}

function safeNumber(value) {
  const n = Number(value);
  return isNaN(n) ? 0 : n;
}

function safeBoolean(value) {
  if (value === true) return true;

  const text = String(value)
    .trim()
    .toLowerCase();

  return (
    text === "true" ||
    text === "verdadero" ||
    text === "si" ||
    text === "sí" ||
    text === "1"
  );
}

function generarIdPedido() {
  const fecha = Utilities.formatDate(new Date(), TZ, "yyyyMMdd");
  const inicial = Date.now() % 100000;
  const hoja = SH_PED();
  const cantidad = hoja.getLastRow() - DATA_ROW + 1;
  const existentes = new Set(cantidad > 0 ? hoja.getRange(DATA_ROW, 1, cantidad, 1).getValues().flat() : []);
  for (let paso = 0; paso < 100000; paso++) {
    const secuencia = String((inicial + paso) % 100000).padStart(5, "0");
    const folio = `P-${fecha}-${secuencia}`;
    if (!existentes.has(folio)) return folio;
  }
  throw new Error("Se agotaron los folios de hoy");
}

function leerEntradaConfig(key) {
  const data = SH_CFG().getDataRange().getValues();

  for (let i = DATA_ROW - 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === key) {
      return { fila: i + 1, valor: String(data[i][1]).trim() };
    }
  }

  return null;
}

function getConfig(key) {
  return leerEntradaConfig(key)?.valor || "";
}

function hashAccessToken(token, salt) {
  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(token || "") + String(salt || ""),
    Utilities.Charset.UTF_8
  );

  return Utilities.base64EncodeWebSafe(bytes);
}

function buscarSesionUsuario(token) {
  const sh = SH_USU();

  if (!sh || !token) return null;

  const data = sh.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {
    const row = data[i];

    if (!row[0] || !safeBoolean(row[7])) continue;

    if (hashAccessToken(token, row[3]) !== String(row[2] || "")) {
      continue;
    }

    sh.getRange(i + 1, 10).setValue(new Date());

    return {
      ok: true,
      id_usuario: String(row[0]),
      nombre_usuario: String(row[1] || ""),
      rol: String(row[6] || "tienda").toLowerCase(),
      id_tienda: String(row[4] || ""),
      nombre_tienda: String(row[5] || "")
    };
  }

  return null;
}

function validarToken(token) {
  return Boolean(token) && token === getConfig("Token Seguridad Script");
}

const REGISTRO_CLAVE_MASTER = "Token Admin Master";
const PREFIJO_SESION_MASTER = "PMSES-";
const PREFIJO_HASH_MASTER = "pande-hash-v1:";
const VIGENCIA_SESION_MASTER = 21600;

function coincideClaveMaster(clave, registro) {
  if (typeof clave !== "string" || !clave || !registro) return false;
  if (!registro.startsWith(PREFIJO_HASH_MASTER)) return clave === registro;
  const [sal, digest] = registro.slice(PREFIJO_HASH_MASTER.length).split(":");
  return Boolean(sal && digest && hashAccessToken(clave, sal) === digest);
}

function llaveSesionMaster(token) {
  return "master-sesion:" + hashAccessToken(token, "");
}

function emitirSesionMaster(registro) {
  const nonce = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "");
  const token = PREFIJO_SESION_MASTER + nonce;
  CacheService.getScriptCache().put(
    llaveSesionMaster(token),
    hashAccessToken(registro, "revision-master"),
    VIGENCIA_SESION_MASTER
  );
  return token;
}

function iniciarSesionMaster(clave) {
  const registro = getConfig(REGISTRO_CLAVE_MASTER);
  if (coincideClaveMaster(clave, registro)) {
    return ok({ token: emitirSesionMaster(registro) });
  }
  const sesion = obtenerSesionAdmin(clave);
  return sesion.rol === "master"
    ? ok({ token: clave })
    : err("Clave de Master incorrecta");
}

function cambiarClaveMaster(b) {
  const nueva = b.clave_nueva;
  if (typeof nueva !== "string" || !/^PDM-[a-zA-Z0-9_-]{32}$/.test(nueva)) {
    return err("Genera la nueva contraseña desde Mi acceso");
  }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return err("Intenta guardar la contraseña de nuevo");
  try {
    const sesion = obtenerSesionAdmin(b.token);
    const entrada = leerEntradaConfig(REGISTRO_CLAVE_MASTER);
    if (sesion.id_usuario !== "MASTER" || !coincideClaveMaster(b.clave_actual, entrada?.valor)) {
      return err("Confirma la contraseña actual de Karla");
    }
    if (coincideClaveMaster(nueva, entrada.valor)) return err("Genera una contraseña diferente");

    const sal = Utilities.getUuid();
    const registro = PREFIJO_HASH_MASTER + sal + ":" + hashAccessToken(nueva, sal);
    const token = emitirSesionMaster(registro);
    SH_CFG().getRange(entrada.fila, 2).setValue(registro);
    SpreadsheetApp.flush();
    logEvent("CLAVE_MASTER_CAMBIADA", { id_usuario: "MASTER" });
    return ok({ token });
  } finally {
    lock.releaseLock();
  }
}

function obtenerSesionAdmin(token) {
  if (typeof token !== "string" || !token) return { ok: false, rol: "" };
  const registro = getConfig(REGISTRO_CLAVE_MASTER);
  const sesionMaster = token.startsWith(PREFIJO_SESION_MASTER) &&
    registro &&
    CacheService.getScriptCache().get(llaveSesionMaster(token)) ===
      hashAccessToken(registro, "revision-master");
  const claveAnterior = !registro.startsWith(PREFIJO_HASH_MASTER) && registro && token === registro;
  if (sesionMaster || claveAnterior || validarToken(token)) {
    return {
      ok: true,
      rol: "master",
      id_usuario: "MASTER",
      nombre_usuario: "Karla",
      id_tienda: "",
      nombre_tienda: "Todas"
    };
  }

  const sesionUsuario = buscarSesionUsuario(token);

  if (sesionUsuario) {
    return sesionUsuario;
  }

  if (
    token === getConfig("Token Admin Dzitya")
  ) {
    return {
      ok: true,
      rol: "tienda",
      id_usuario: "LEGACY-DZITYA",
      nombre_usuario: "Acceso anterior Dzityá",
      id_tienda: "DZITYA",
      nombre_tienda: "Dzityá"
    };
  }

  if (
    token === getConfig("Token Admin Lavin")
  ) {
    return {
      ok: true,
      rol: "tienda",
      id_usuario: "LEGACY-LAVIN",
      nombre_usuario: "Acceso anterior García Lavín",
      id_tienda: "LAVIN",
      nombre_tienda: "García Lavín"
    };
  }

  if (
    token === getConfig("Token Admin Empleadas")
  ) {
    return {
      ok: true,
      rol: "tienda",
      id_usuario: "LEGACY-EMPLEADAS",
      nombre_usuario: "Acceso anterior empleadas",
      id_tienda: "LAVIN",
      nombre_tienda: "García Lavín"
    };
  }

  return {
    ok: false,
    rol: "",
    id_usuario: "",
    nombre_usuario: "",
    id_tienda: "",
    nombre_tienda: ""
  };
}

function validarTokenEmpleado(token) {
  return obtenerSesionAdmin(token).ok;
}

function validarTokenMaster(token) {
  return obtenerSesionAdmin(token).rol === "master";
}

// ════════════════════════════════════════════════════════════
// LOGGER
// ════════════════════════════════════════════════════════════

function logEvent(tipo, payload, respuesta = "") {
  try {
    SH_LOG().appendRow([
      new Date(),
      tipo,
      JSON.stringify(payload, (key, value) =>
        ["token", "clave_actual", "clave_nueva", "codigo_acceso"].includes(key) ? undefined : value),
      typeof respuesta === "string"
        ? respuesta
        : JSON.stringify(respuesta)
    ]);
  } catch (_) {}
}

// ════════════════════════════════════════════════════════════
// doGet
// ════════════════════════════════════════════════════════════

function doGet(e) {

  try {

    const params = e.parameter;
    const action = params.action || "ping";

    if (params.pande_sid) {
  return responderAccesoPorSid(params);
}

    if (action === "ping") {
      return ok({
        msg: "Pandé backend activo"
      });
    }

    if (action === "getAdminSession") {

      const sesion =
        obtenerSesionAdmin(params.token);

      if (!sesion.ok) {
        return err("Token inválido");
      }

      return ok({
        sesion
      });
    }

    // Catálogo público

    // Tiendas públicas
    if (action === "getTiendas") {

      if (params.key !== FRONTEND_KEY) {
        return err("Frontend key inválida");
      }

      return ok(datosTiendasConFichas(false));
    }

    if (action === "cotizarRuta") {
      if (params.key !== FRONTEND_KEY) {
        return err("Frontend key inválida");
      }

      return cotizarRuta(params);
    }

    if (action === "getCatalogoPublico") {

      if (params.key !== FRONTEND_KEY) {
        return err("Frontend key inválida");
      }

      const cache = CacheService.getScriptCache();
const cached = cache.get("catalogo_publico");

if (cached) {
  return ok({
    productos: JSON.parse(cached)
  });
}

    

const productos = leerCatalogoPublico();

cache.put(
  "catalogo_publico",
  JSON.stringify(productos),
  300
);

return ok({
  productos
});
    }

    if (action === "getCatalogoPorTienda") {

      if (params.key !== FRONTEND_KEY) {
        return err("Frontend key inválida");
      }

      if (!params.id_tienda) {
        return err("ID de tienda requerido");
      }

      return ok({
        productos: leerCatalogoPorTienda(params.id_tienda),
        tiendas: leerTiendas(),
        id_tienda: params.id_tienda
      });
    }

    // Acciones para tiendas y master
    if (
      action === "getPedidos" ||
      action === "getPedidosPendientes" ||
      action === "getHistorial7Dias" ||
      action === "getHistorialOperativo" ||
      action === "getHistorial30Dias"
    ) {
      const sesion =
        obtenerSesionAdmin(params.token);

      if (!sesion.ok) {
        return err("Token inválido");
      }

      let pedidos = [];

      if (action === "getPedidos") {
        pedidos = leerPedidos(params.fecha || null);
      }

      if (action === "getPedidosPendientes") {
        pedidos = leerPedidos(null, [
          "Nuevo",
          "Confirmado",
          "Listo",
          "En camino"
        ], true);
      }

      if (action === "getHistorial7Dias") {
        pedidos = leerHistorial7Dias();
      }

      if (action === "getHistorialOperativo") {
        const dias = Number(params.dias);
        if (![7, 15, 30, 60].includes(dias)) return err("Selecciona un período válido");
        pedidos = leerHistorialDias(dias);
      }

      if (action === "getHistorial30Dias") {
        if (sesion.rol !== "master") {
          return err("El historial completo es exclusivo de Master");
        }

        pedidos = leerHistorialDias(30);
      }

      const pedidosFiltrados =
        sesion.rol === "master"
          ? pedidos
          : pedidos.filter(p =>
              p.id_tienda === sesion.id_tienda ||
              (
                !p.id_tienda &&
                p.nombre_tienda === sesion.nombre_tienda
              )
            );

      if (action === "getPedidosPendientes") {
        const hayEntregas = pedidosFiltrados.some(pedido => pedido.tipo_entrega === "Domicilio");
        const telefonos = new Map(hayEntregas
          ? leerClientes().map(cliente => [cliente.id_cliente, normalizePhone(cliente.telefono)])
          : []);
        const activos = pedidosFiltrados.map(({ id_cliente, ...pedido }) => ({
          ...pedido,
          telefono_contacto: pedido.tipo_entrega === "Domicilio" ? telefonos.get(id_cliente) || "" : ""
        }));
        return ok({ pedidos: activos, sesion });
      }
      return ok({ pedidos: pedidosFiltrados, sesion });
    }

    // Catálogo e inventario para empleadas y master
    if (
      action === "getCatalogo" ||
      action === "getInventario" ||
      action === "getConteosInventario" ||
      action === "getDiferenciasInventario" ||
      action === "getTiendasAdmin" ||
      action === "getAvisosReposicion"
    ) {
      const sesion = obtenerSesionAdmin(params.token);
      if (!sesion.ok) {
        return err("Token inválido");
      }

      if (action === "getCatalogo") {
        return ok({
          productos: leerCatalogo(),
          sesion
        });
      }

      if (action === "getInventario") {
        const inventario = leerInventario();
        const idTienda = sesion.rol === "master"
          ? String(params.id_tienda || "")
          : sesion.id_tienda;
        const stockTienda = idTienda ? inventario.filter(item => item.id_tienda === idTienda) : [];

        return ok({
          inventario: sesion.rol === "master" ? inventario : stockTienda,
          estado_inventario: idTienda
            ? construirEstadoInventarioDiario(idTienda, sesion)
            : null,
          ...(params.con_catalogo === "1" ? {
            productos: productosParaConteo(leerCatalogo()),
            version_existencias: versionExistencias(stockTienda)
          } : {}),
          sesion
        });
      }

      if (action === "getConteosInventario") {
        if (sesion.rol !== "master") return err("Consulta exclusiva del Master");
        const idTienda = String(params.id_tienda || "");
        const fecha = String(params.fecha || fechaLocalInventario(new Date()));
        if (!idTienda || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
          return err("Selecciona la sucursal y la fecha del conteo");
        }
        return ok({ estado_inventario: construirEstadoInventarioDiario(idTienda, sesion, fecha) });
      }

      if (action === "getDiferenciasInventario") {
        if (sesion.rol !== "master") return err("Consulta exclusiva del Master");
        return ok({ diferencias: diferenciasPendientesInventario() });
      }

      if (action === "getAvisosReposicion") {
        return ok({
          avisos: leerAvisosReposicion(sesion),
          sesion
        });
      }

      return ok(sesion.rol === "master"
        ? datosTiendasConFichas(true)
        : { tiendas: leerTiendas() });
    }

    // Acciones solo master
    if (
      action === "getClientes" ||
      action === "getUsuarios" ||
      action === "getReporteMensual"
    ) {
      if (!validarTokenMaster(params.token)) {
        return err("Token inválido");
      }

      if (action === "getUsuarios") {
        return ok({ usuarios: leerUsuarios() });
      }

      if (action === "getReporteMensual") {
        return ok({ reporte: construirReporteMensual(params.mes) });
      }

      return ok({
        clientes: leerClientes()
      });
    }

    return err("Acción no reconocida");

  } catch (error) {

    logEvent("ERROR_DOGET", {}, error.toString());

    return err("Error interno", {
      detail: error.toString()
    });
  }
}

// ════════════════════════════════════════════════════════════
// doPost
// ════════════════════════════════════════════════════════════

function doPost(e) {

  try {

    const body = JSON.parse(e.postData.contents || "{}");

    const action = body.action || "";
    if (action === "iniciarSesionMaster") return iniciarSesionMaster(body.clave);
    if (action === "avisosPedidos") return operarAvisosPedidos_(body);

    const publicActions = [
      "registrarPedido",
      "registrarLead",
      "registrarAvisoReposicion"
    ];

    const empleadoActions = [
      "actualizarEstatus",
      "updateDisponible",
      "guardarInventarioDiario",
      "registrarConteoInventario",
      "confirmarRevisionInventario",
      "reportarInconsistenciaInventario",
      "marcarAvisoReposicionEnviado"
    ];

    const masterActions = [
      "aprobarPago",
      "aprobarEntrega",
      "actualizarPerfil",
      "updateProducto",
      "crearProducto",
      "crearTienda",
      "updateTienda",
      "crearUsuario",
      "updateUsuario",
      "asignarSucursalSalida",
      "cambiarClaveMaster",
      "revisarDiferenciaInventario"
    ];

    if (publicActions.includes(action)) {
      // Puede continuar sin token
    } else if (empleadoActions.includes(action)) {
      if (!validarTokenEmpleado(body.token)) {
        return err("Token inválido");
      }
    } else if (masterActions.includes(action)) {
      if (!validarTokenMaster(body.token)) {
        return err("Token inválido");
      }
    } else {
      return err("Acción no reconocida");
    }

    switch (action) {

      case "registrarPedido":
        return registrarPedido(body);

      case "registrarLead":
        return registrarLead(body);

      case "registrarAvisoReposicion":
        return registrarAvisoReposicion(body);

            case "actualizarEstatus":
        return actualizarEstatus(body);

      case "aprobarPago":
        return aprobarPago(body);

      case "aprobarEntrega":
        return aprobarEntrega(body);

      case "actualizarPerfil":
        return actualizarPerfil(body);

      case "updateDisponible":
        return updateDisponible(body);

      case "guardarInventarioDiario":
        return guardarConteoInventario(body, true);

      case "registrarConteoInventario":
        return guardarConteoInventario(body, false);

      case "revisarDiferenciaInventario":
        return revisarDiferenciaInventario(body);

      case "confirmarRevisionInventario":
        return confirmarRevisionInventario(body);

      case "reportarInconsistenciaInventario":
        return reportarInconsistenciaInventario(body);

      case "marcarAvisoReposicionEnviado":
        return marcarAvisoReposicionEnviado(body);

      case "updateProducto":
        return updateProducto(body);

      case "crearProducto":
        return crearProducto(body);

      case "crearTienda":
        return guardarTienda(body, true);

      case "updateTienda":
        return guardarTienda(body, false);

      case "crearUsuario":
        return crearUsuario(body);

      case "updateUsuario":
        return updateUsuario(body);

      case "asignarSucursalSalida":
        return asignarSucursalSalida(body);

      case "cambiarClaveMaster":
        return cambiarClaveMaster(body);

      default:
        return err("Acción no reconocida");
    }

  } catch (error) {

    logEvent("ERROR_DOPOST", {}, error.toString());

    return err("Error interno", {
      detail: error.toString()
    });
  }
  
}

// ════════════════════════════════════════════════════════════
// REGISTRAR PEDIDO
// ════════════════════════════════════════════════════════════

function prepararProductosPedido(productosSolicitados, idTienda) {
  const catalogo = leerCatalogo();
  const inventario = leerInventario();
  const productos = [];

  for (let i = 0; i < productosSolicitados.length; i++) {
    const solicitado = productosSolicitados[i];
    const producto = catalogo.find(p => p.id === solicitado.id);
    const cantidad = Math.floor(safeNumber(solicitado.qty));

    if (!producto || cantidad < 1 || producto.disponible !== true) {
      throw new Error("Producto inválido o no disponible: " + (solicitado.id || ""));
    }

    if (producto.pedido_especial === true || producto.categoria === "PedEsp") {
      throw new Error("Los pedidos especiales se atienden por teléfono");
    }

    const stock = inventario.find(item =>
      item.id_tienda === idTienda && item.id_producto === producto.id
    );

    if (!stock || stock.disponible !== true) {
      throw new Error("Producto agotado: " + producto.nombre);
    }

    if (stock.cantidad !== null && stock.cantidad < cantidad) {
      throw new Error("Cantidad insuficiente de " + producto.nombre);
    }

    productos.push({
      id: producto.id,
      nombre: producto.nombre,
      categoria: producto.categoria,
      precio: safeNumber(producto.precio),
      qty: cantidad
    });
  }

  return productos;
}

function descontarInventarioPedido(productos, idTienda) {
  const sh = SH_INV();
  const data = sh.getDataRange().getValues();

  productos.forEach(producto => {
    for (let i = 1; i < data.length; i++) {
      if (data[i][0] !== idTienda || data[i][1] !== producto.id) continue;

      if (data[i][3] === "" || data[i][3] === null) return;

      const nuevaCantidad = Math.max(0, safeNumber(data[i][3]) - producto.qty);
      sh.getRange(i + 1, 3, 1, 3).setValues([[
        nuevaCantidad > 0,
        nuevaCantidad,
        new Date()
      ]]);
      return;
    }
  });

}

function restaurarInventarioPedido(productos, idTienda) {
  const sh = SH_INV();
  const data = sh.getDataRange().getValues();

  productos.forEach(producto => {
    for (let i = 1; i < data.length; i++) {
      if (data[i][0] !== idTienda || data[i][1] !== producto.id) continue;

      if (data[i][3] === "" || data[i][3] === null) return;

      const nuevaCantidad =
        safeNumber(data[i][3]) + Math.max(0, safeNumber(producto.qty));

      sh.getRange(i + 1, 3, 1, 3).setValues([[
        nuevaCantidad > 0,
        nuevaCantidad,
        new Date()
      ]]);

      data[i][2] = nuevaCantidad > 0;
      data[i][3] = nuevaCantidad;
      return;
    }
  });

  SpreadsheetApp.flush();
  marcarAvisosListosPorInventario(idTienda);
}

function columnaSolicitudPedido(sh) {
  const encabezado = "ID_Solicitud_Registro";
  const ultima = sh.getLastColumn();
  const columnas = sh.getRange(2, 1, 1, ultima).getValues()[0];
  const existente = columnas.indexOf(encabezado);
  if (existente >= 43) return existente + 1;

  const columna = Math.max(44, ultima + 1);
  const capacidad = sh.getMaxColumns();
  if (capacidad < columna) sh.insertColumnsAfter(capacidad, columna - capacidad);
  sh.getRange(2, columna).setValue(encabezado);
  return columna;
}

function registrarPedido(b) {

  const lock = LockService.getScriptLock();
  const { solicitud_id: solicitud, ...datosRegistro } = b;

  try {

    if (!lock.tryLock(10000)) {
      return err("La tienda está procesando otro pedido. Intenta nuevamente.");
    }

    // VALIDACIONES

    if (!b.nombre) {
      return err("Nombre requerido");
    }

    if (!b.telefono) {
      return err("Teléfono requerido");
    }

    if (!b.productos || !b.productos.length) {
      return err("Productos vacíos");
    }

    const telefono = normalizePhone(b.telefono);

    if (!telefono) {
      return err("Teléfono inválido");
    }

    if (!b.id_tienda) {
      return err("Sucursal elegida requerida");
    }

    const sh = SH_PED();
    let columnaSolicitud = 0;
    if (solicitud !== undefined) {
      if (typeof solicitud !== "string" ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(solicitud)) {
        return err("Identificador de solicitud inválido");
      }
      columnaSolicitud = columnaSolicitudPedido(sh);
      const filas = sh.getLastRow() - DATA_ROW + 1;
      if (filas > 0) {
        const solicitudes = sh.getRange(DATA_ROW, columnaSolicitud, filas, 1).getValues();
        const indice = solicitudes.findIndex(([id]) => id === solicitud);
        if (indice >= 0) {
          const registrado = sh.getRange(DATA_ROW + indice, 1, 1, 37).getValues()[0];
          return ok({ id_pedido: registrado[0], total: registrado[11], id_tienda: registrado[24] });
        }
      }
    }

    const tienda = leerTiendas(true).find(t => t.activa && t.id_tienda === b.id_tienda);
    if (!tienda) return err("La sucursal elegida ya no está disponible");

    const fechaEntrega = String(b.fecha_entrega || "").trim();
    const horaEntrega = String(b.hora_entrega || "").trim();
    const esEntregaDomicilio = String(b.tipo_entrega || "").toLowerCase() === "domicilio";
    const problemaHorario = validarHorarioPedido(tienda, fechaEntrega, horaEntrega, esEntregaDomicilio);
    if (problemaHorario) return problemaHorario;

    const productosPedido = prepararProductosPedido(
      b.productos,
      String(b.id_tienda)
    );

    const subtotal = productosPedido.reduce(
      (total, p) => total + p.precio * p.qty,
      0
    );
    const envio = safeNumber(b.costo_envio);
    const distanciaEnvioKm = Number(b.distancia_envio_km);
    const envioSujetoConfirmacion =
      safeBoolean(b.envio_sujeto_confirmacion);

    if (
      b.cotizacion_id_tienda &&
      String(b.cotizacion_id_tienda) !== String(b.id_tienda)
    ) {
      return err("La cotización corresponde a otra sucursal");
    }

    if (esEntregaDomicilio && !envioSujetoConfirmacion) {
      if (!isFinite(distanciaEnvioKm) || distanciaEnvioKm <= 0) {
        return err("Distancia de envío inválida");
      }

      const costoEnvioEsperado =
        calcularCostoEnvioPorDistancia(distanciaEnvioKm);

      if (Math.abs(envio - costoEnvioEsperado) > 0.01) {
        return err("El costo de envío no coincide con la distancia cotizada", {
          costo_recibido: envio,
          costo_esperado: costoEnvioEsperado,
          distancia_km: distanciaEnvioKm,
          id_tienda: b.id_tienda
        });
      }
    }

    const total = subtotal + envio;

    if (total <= 0) {
      return err("Total inválido");
    }

    const idPedido = generarIdPedido();

    // Buscar cliente

    let idCliente = buscarClientePorTel(telefono);

    if (!idCliente) {

      idCliente = registrarLeadInterno({
        nombre: b.nombre,
        telefono,
        email: b.email || "",
        colonia: b.colonia || "",
        canal: "Catalogo",
        dieta: b.perfil_dieta || "",
        ocasion: b.ocasion || ""
      });
    }

    // Productos

    const productosResumen = productosPedido
      .map(p => `${p.nombre} x${p.qty}`)
      .join(", ");

    const categorias = [
      ...new Set(
        productosPedido.map(p => p.categoria || "")
      )
    ].join(", ");

    const cantidadItems = productosPedido.reduce(
      (acc, p) => acc + safeNumber(p.qty),
      0
    );

    const pedidoEspecial = productosPedido.some(
      p => p.pedido_especial === true
    );

    const diaSemana = Utilities.formatDate(
      new Date(),
      TZ,
      "EEEE"
    );

const notasConAcceso = [
  b.notas || "",
  b.sid_acceso ? "SID acceso: " + b.sid_acceso : "",
  b.lead_id ? "Lead Kommo: " + b.lead_id : "",
  b.contact_id ? "Contacto Kommo: " + b.contact_id : ""
].filter(Boolean).join(" | ");


    // APPEND

    const metodoPago =
      b.metodo_pago || "Efectivo";

    const estatusPago =
      metodoPago === "Transferencia"
        ? "Pendiente"
        : "Pago en tienda";

    const esProgramado =
      Boolean(fechaEntrega);

    const esPersonalizado =
      Boolean(b.es_personalizado) ||
      pedidoEspecial;

    const anticipoRequerido =
      esPersonalizado
        ? total * 0.5
        : 0;

    const anticipoPagado =
      safeNumber(b.anticipo_pagado);

    const filaPedido = [
      idPedido,                         // A
      new Date(),                       // B
      idCliente,                        // C
      b.nombre || "",                   // D
      b.nombre_tienda || b.sucursal || "Lavin", // E
      b.tipo_entrega || "Recoger",      // F
      b.direccion_entrega || "",        // G
      productosResumen,                 // H
      JSON.stringify(productosPedido),  // I
      subtotal,                         // J
      envio,                            // K
      total,                            // L
      metodoPago,                       // M
      estatusPago,                      // N
      "Nuevo",                          // O
      "",                               // P
      "",                               // Q
      "",                               // R
      diaSemana,                        // S
      pedidoEspecial,                   // T
      notasConAcceso,                    // U
      b.id_kommo || b.lead_id || "",                 // V
      categorias,                       // W
      cantidadItems,                    // X
      b.id_tienda || "",                // Y
      b.nombre_tienda || "",            // Z
      fechaEntrega,                     // AA
      horaEntrega,                      // AB
      esProgramado,                     // AC
      esPersonalizado,                  // AD
      anticipoRequerido,                // AE
      anticipoPagado,                   // AF
      envio,                            // AG
      b.ubicacion_url || "",            // AH
      b.nombre_receptor || "",          // AI
      isFinite(distanciaEnvioKm) ? distanciaEnvioKm : 0, // AJ
      envioSujetoConfirmacion,            // AK
      "",                               // AL ID tienda salida interna
      "",                               // AM Nombre tienda salida interna
      "",                               // AN Anulado por
      "",                               // AO Motivo anulación
      "",                               // AP Fecha anulación
      "Sistema"                         // AQ Último cambio
    ];
    if (columnaSolicitud) {
      while (filaPedido.length < columnaSolicitud - 1) filaPedido.push("");
      filaPedido.push(solicitud);
    }
    try {
      marcarPedidoParaAviso_(sh, filaPedido);
    } catch (_) {
      console.warn("No se pudo poner el pedido en la cola de avisos");
    }
    sh.appendRow(filaPedido);

    descontarInventarioPedido(productosPedido, String(b.id_tienda));

    actualizarFechaCompra(idCliente);

    logEvent("PEDIDO_REGISTRADO", datosRegistro, {
      idPedido
    });

    logEvent("COTIZACION_ENVIO_APLICADA", {
      id_pedido: idPedido,
      id_tienda: b.id_tienda || "",
      nombre_tienda: b.nombre_tienda || "",
      distancia_envio_km: isFinite(distanciaEnvioKm)
        ? distanciaEnvioKm
        : null,
      costo_envio: envio,
      cotizacion_clave: b.cotizacion_clave || "",
      cotizacion_generada_en: b.cotizacion_generada_en || "",
      cotizacion_metodo: b.cotizacion_metodo || "",
      origen: {
        lat: safeNumber(b.cotizacion_origen_lat),
        lng: safeNumber(b.cotizacion_origen_lng)
      },
      destino: {
        lat: safeNumber(b.cotizacion_destino_lat),
        lng: safeNumber(b.cotizacion_destino_lng)
      }
    });

    return ok({
      id_pedido: idPedido,
      id_cliente: idCliente,
      total,
      id_tienda: b.id_tienda || "",
      distancia_envio_km: isFinite(distanciaEnvioKm)
        ? distanciaEnvioKm
        : null,
      costo_envio: envio
    });

  } catch (error) {

    logEvent("ERROR_REGISTRAR_PEDIDO", datosRegistro, error.toString());

    return err("Error registrando pedido", {
      detail: error.toString()
    });
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

// ════════════════════════════════════════════════════════════
// REGISTRAR LEAD
// ════════════════════════════════════════════════════════════

function registrarLead(b) {

  try {

    const telefono = normalizePhone(b.telefono);

    if (!telefono) {
      return err("Teléfono requerido");
    }

    const existente = buscarClientePorTel(telefono);

    if (existente) {

      if (b.id_kommo) {
        actualizarCampoCliente(existente, 18, b.id_kommo);
      }

      return ok({
        id_cliente: existente,
        nuevo: false
      });
    }

    const id = registrarLeadInterno({
      ...b,
      telefono
    });

    logEvent("LEAD_REGISTRADO", b, {
      id
    });

    return ok({
      id_cliente: id,
      nuevo: true
    });

  } catch (error) {

    logEvent("ERROR_REGISTRAR_LEAD", b, error.toString());

    return err("Error registrando lead");
  }
}

function registrarLeadInterno(b) {

  const sh = SH_CLI();

  const id = "CLI-" +
    Utilities.getUuid()
      .substring(0, 8)
      .toUpperCase();

  sh.appendRow([
    id,
    b.nombre || "",
    normalizePhone(b.telefono),
    b.email || "",
    b.colonia || "",
    inferirZona(b.colonia),
    inferirSucursal(b.colonia),
    b.dieta || "",
    b.ocasion || "",
    b.canal || "WhatsApp",
    new Date(),
    "",
    0,
    0,
    "",
    0,
    true,
    b.id_kommo || "",
    b.notas || ""
  ]);

  return id;
}

// ════════════════════════════════════════════════════════════
// ACTUALIZAR ESTATUS
// ════════════════════════════════════════════════════════════

function actualizarEstatus(b) {
  const lock = b.estatus_pedido === "Cancelado" ? LockService.getScriptLock() : null;
  if (lock && !lock.tryLock(10000)) return err("La sucursal está actualizando existencias. Intenta nuevamente.");

  try {

    const fila = buscarFilaPedido(b.id_pedido);

    if (!fila) {
      return err("Pedido no encontrado");
    }

    const sh = SH_PED();
    const sesion = obtenerSesionAdmin(b.token);
    const row = sh.getRange(fila, 1, 1, 43).getValues()[0];
    const estatusActual = String(row[14] || "Nuevo");
    const nuevoEstatus = String(b.estatus_pedido || "");
    const idTiendaPedido = String(row[24] || "");
    let productosParaRestaurar = [];

    if (nuevoEstatus === "Cancelado" && estatusActual !== "Cancelado") {
      try {
        productosParaRestaurar = JSON.parse(String(row[8] || "[]"));
      } catch (_) {
        productosParaRestaurar = [];
      }
    }

    if (sesion.rol !== "master" && idTiendaPedido !== sesion.id_tienda) {
      return err("El pedido pertenece a otra sucursal");
    }

    const transiciones = {
      "Nuevo": "Confirmado",
      "Confirmado": "Listo",
      "Listo": "En camino",
      "En camino": "Entregado"
    };

    if (
      nuevoEstatus === "Cancelado" &&
      (sesion.rol !== "master" || !String(b.motivo_anulacion || "").trim())
    ) {
      return err("Solo Master puede anular e indicar el motivo");
    }

    if (
      sesion.rol !== "master" &&
      nuevoEstatus &&
      transiciones[estatusActual] !== nuevoEstatus
    ) {
      return err("Cambio de estado no permitido");
    }

    if (nuevoEstatus) {
      sh.getRange(fila, 15).setValue(nuevoEstatus);

      if (nuevoEstatus === "Cancelado") {
        sh.getRange(fila, 40, 1, 3).setValues([[
          sesion.nombre_usuario || "Master",
          String(b.motivo_anulacion).trim(),
          new Date()
        ]]);

        if (productosParaRestaurar.length) {
          restaurarInventarioPedido(
            productosParaRestaurar,
            idTiendaPedido
          );
        }
      }
    }

    if (b.estatus_pago) {
      sh.getRange(fila, 14).setValue(b.estatus_pago);
    }

    if (b.comprobante_url) {
      sh.getRange(fila, 16).setValue(b.comprobante_url);
    }

    sh.getRange(fila, 43).setValue(
      sesion.nombre_usuario || sesion.nombre_tienda || "Sistema"
    );

    logEvent("ESTATUS_ACTUALIZADO", b);

    return ok({
      fila
    });

  } catch (error) {

    logEvent("ERROR_ESTATUS", b, error.toString());

    return err("Error actualizando estatus");
  } finally {
    if (lock) lock.releaseLock();
  }
}

// ════════════════════════════════════════════════════════════
// APROBAR PAGO
// ════════════════════════════════════════════════════════════

function aprobarPago(b) {

  try {

    const fila = buscarFilaPedido(b.id_pedido);

    if (!fila) {
      return err("Pedido no encontrado");
    }

    const sh = SH_PED();

    sh.getRange(fila, 14).setValue("Pagado");

    logEvent("PAGO_APROBADO", b);

    return ok({
      id_pedido: b.id_pedido
    });

  } catch (error) {

    logEvent("ERROR_APROBAR_PAGO", b, error.toString());

    return err("Error aprobando pago");
  }
}


// ════════════════════════════════════════════════════════════
// APROBAR ENTREGA
// ════════════════════════════════════════════════════════════

function aprobarEntrega(b) {

  try {

    const fila = buscarFilaPedido(b.id_pedido);

    if (!fila) {
      return err("Pedido no encontrado");
    }

    const sh = SH_PED();

    sh.getRange(fila, 15).setValue("Listo");
    sh.getRange(fila, 14).setValue("Pagado");
    sh.getRange(fila, 17).setValue(
      b.aprobado_por || "Karla"
    );
    sh.getRange(fila, 18).setValue(
      new Date()
    );

    logEvent("ENTREGA_APROBADA", b);

    return ok({
      id_pedido: b.id_pedido
    });

  } catch (error) {

    logEvent("ERROR_APROBAR", b, error.toString());

    return err("Error aprobando entrega");
  }
}

// ════════════════════════════════════════════════════════════
// ACTUALIZAR PERFIL
// ════════════════════════════════════════════════════════════

function actualizarPerfil(b) {

  try {

    const id =
      b.id_cliente ||
      buscarClientePorTel(b.telefono);

    if (!id) {
      return err("Cliente no encontrado");
    }

    if (b.dieta) {
      actualizarCampoCliente(id, 8, b.dieta);
    }

    if (b.ocasion) {
      actualizarCampoCliente(id, 9, b.ocasion);
    }

    if (b.colonia) {

      actualizarCampoCliente(id, 5, b.colonia);

      actualizarCampoCliente(
        id,
        6,
        inferirZona(b.colonia)
      );

      actualizarCampoCliente(
        id,
        7,
        inferirSucursal(b.colonia)
      );
    }

    if (b.id_kommo) {
      actualizarCampoCliente(id, 18, b.id_kommo);
    }

    return ok({
      id_cliente: id
    });

  } catch (error) {

    logEvent("ERROR_PERFIL", b, error.toString());

    return err("Error actualizando perfil");
  }
}

// ════════════════════════════════════════════════════════════
// DISPONIBILIDAD CATÁLOGO
// ════════════════════════════════════════════════════════════

const AVISOS_REPOSICION_HEADERS = [
  "ID_Aviso", "Fecha_Solicitud", "ID_Tienda", "Nombre_Tienda",
  "ID_Producto", "Nombre_Producto", "Nombre_Cliente", "WhatsApp",
  "Consentimiento", "Estado", "Fecha_Listo", "Fecha_Envio",
  "ID_Usuario_Envio", "Nombre_Usuario_Envio", "Ultima_Actualizacion"
];

function asegurarHojaAvisosReposicion() {
  const existente = SH_AVI();
  if (existente) return existente;

  return asegurarHojaMigracion(
    "Avisos_Reposicion",
    1,
    AVISOS_REPOSICION_HEADERS
  );
}

function filaAAvisoReposicion(row) {
  return {
    id_aviso: String(row[0] || ""),
    fecha_solicitud: row[1] || "",
    id_tienda: String(row[2] || ""),
    nombre_tienda: String(row[3] || ""),
    id_producto: String(row[4] || ""),
    nombre_producto: String(row[5] || ""),
    nombre_cliente: String(row[6] || ""),
    whatsapp: String(row[7] || ""),
    consentimiento: safeBoolean(row[8]),
    estado: String(row[9] || "PENDIENTE").toUpperCase(),
    fecha_listo: row[10] || "",
    fecha_envio: row[11] || "",
    id_usuario_envio: String(row[12] || ""),
    nombre_usuario_envio: String(row[13] || ""),
    ultima_actualizacion: row[14] || ""
  };
}

function registrarAvisoReposicion(b) {
  const lock = LockService.getScriptLock();

  try {
    if (b.key !== FRONTEND_KEY) return err("Frontend key inválida");
    if (!lock.tryLock(10000)) {
      return err("Estamos registrando otra solicitud. Intenta nuevamente.");
    }

    const idTienda = String(b.id_tienda || "").trim().toUpperCase();
    const idProducto = String(b.id_producto || "").trim();
    const nombreCliente = String(b.nombre || "").trim().slice(0, 80);
    const whatsapp = normalizePhone(b.whatsapp);

    if (!idTienda || !idProducto) return err("Sucursal y producto requeridos");
    if (nombreCliente.length < 2) return err("Ingresa tu nombre");
    if (!whatsapp) return err("WhatsApp inválido");
    if (b.consentimiento !== true) {
      return err("Necesitamos tu autorización para enviarte el aviso");
    }

    const tienda = leerTiendas().find(item =>
      String(item.id_tienda).toUpperCase() === idTienda
    );
    const producto = leerCatalogoPublico().find(item =>
      String(item.id) === idProducto &&
      item.pedido_especial !== true &&
      item.categoria !== "PedEsp"
    );

    if (!tienda) return err("Sucursal no disponible");
    if (!producto) return err("Producto no disponible para avisos");
    if (productoDisponibleEnTienda(idTienda, idProducto)) {
      return err("Este producto ya está disponible en la sucursal elegida");
    }

    const sh = asegurarHojaAvisosReposicion();
    const data = sh.getDataRange().getValues();

    for (let i = 1; i < data.length; i++) {
      const aviso = filaAAvisoReposicion(data[i]);
      if (
        aviso.id_tienda === idTienda &&
        aviso.id_producto === idProducto &&
        normalizePhone(aviso.whatsapp) === whatsapp &&
        ["PENDIENTE", "LISTO"].includes(aviso.estado)
      ) {
        return ok({ aviso, ya_registrado: true });
      }
    }

    const ahora = new Date();
    const idAviso = "AVI-" +
      Utilities.formatDate(ahora, TZ, "yyyyMMdd-HHmmss") + "-" +
      Utilities.getUuid().slice(0, 8).toUpperCase();

    const fila = [
      idAviso, ahora, idTienda, tienda.nombre, idProducto, producto.nombre,
      nombreCliente, whatsapp, true, "PENDIENTE", "", "", "", "", ahora
    ];

    sh.appendRow(fila);
    const aviso = filaAAvisoReposicion(fila);

    logEvent("AVISO_REPOSICION_SOLICITADO", {
      id_aviso: idAviso,
      id_tienda: idTienda,
      id_producto: idProducto,
      whatsapp
    });

    return ok({ aviso, ya_registrado: false });
  } catch (error) {
    logEvent("ERROR_AVISO_REPOSICION", b, error.toString());
    return err("No pudimos registrar el aviso", { detail: error.toString() });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function leerAvisosReposicion(sesion) {
  const sh = asegurarHojaAvisosReposicion();
  const data = sh.getDataRange().getValues();
  const avisos = [];

  for (let i = 1; i < data.length; i++) {
    if (!data[i][0]) continue;
    const aviso = filaAAvisoReposicion(data[i]);

    if (
      sesion.rol !== "master" &&
      aviso.id_tienda !== String(sesion.id_tienda || "")
    ) continue;

    avisos.push(aviso);
  }

  const prioridad = { LISTO: 0, PENDIENTE: 1, ENVIADO: 2 };
  return avisos.sort((a, b) => {
    const porEstado = (prioridad[a.estado] ?? 9) - (prioridad[b.estado] ?? 9);
    if (porEstado !== 0) return porEstado;
    return new Date(b.fecha_solicitud || 0) - new Date(a.fecha_solicitud || 0);
  });
}

function marcarAvisosListosPorInventario(idTienda, idProducto) {
  const sh = asegurarHojaAvisosReposicion();
  const data = sh.getDataRange().getValues();
  const tienda = String(idTienda || "");
  const producto = String(idProducto || "");
  const ahora = new Date();
  let actualizados = 0;

  for (let i = 1; i < data.length; i++) {
    const aviso = filaAAvisoReposicion(data[i]);
    if (aviso.estado !== "PENDIENTE") continue;
    if (aviso.id_tienda !== tienda) continue;
    if (producto && aviso.id_producto !== producto) continue;
    if (!productoDisponibleEnTienda(tienda, aviso.id_producto)) continue;

    sh.getRange(i + 1, 10, 1, 6).setValues([[
      "LISTO", ahora, "", "", "", ahora
    ]]);
    actualizados++;
  }

  if (actualizados) {
    logEvent("AVISOS_REPOSICION_LISTOS", {
      id_tienda: tienda,
      id_producto: producto,
      cantidad: actualizados
    });
  }

  return actualizados;
}

function marcarAvisoReposicionEnviado(b) {
  try {
    const sesion = obtenerSesionAdmin(b.token);
    const idAviso = String(b.id_aviso || "").trim();
    const sh = asegurarHojaAvisosReposicion();
    const data = sh.getDataRange().getValues();

    if (!idAviso) return err("Aviso requerido");

    for (let i = 1; i < data.length; i++) {
      const aviso = filaAAvisoReposicion(data[i]);
      if (aviso.id_aviso !== idAviso) continue;

      if (
        sesion.rol !== "master" &&
        aviso.id_tienda !== String(sesion.id_tienda || "")
      ) return err("No puedes administrar avisos de otra sucursal");

      if (aviso.estado === "ENVIADO") {
        return ok({ aviso, ya_enviado: true });
      }

      if (aviso.estado !== "LISTO") {
        return err("El producto todavía no está disponible");
      }

      const ahora = new Date();
      sh.getRange(i + 1, 10, 1, 6).setValues([[
        "ENVIADO",
        aviso.fecha_listo || ahora,
        ahora,
        sesion.id_usuario || "MASTER",
        sesion.nombre_usuario || "Karla",
        ahora
      ]]);

      const actualizado = filaAAvisoReposicion(
        sh.getRange(i + 1, 1, 1, 15).getValues()[0]
      );

      logEvent("AVISO_REPOSICION_ENVIADO", {
        id_aviso: idAviso,
        id_usuario: sesion.id_usuario || "MASTER"
      });

      return ok({ aviso: actualizado, ya_enviado: false });
    }

    return err("Aviso no encontrado");
  } catch (error) {
    logEvent("ERROR_MARCAR_AVISO_ENVIADO", b, error.toString());
    return err("No pudimos actualizar el aviso", { detail: error.toString() });
  }
}

function updateDisponible(b) {
  const lock = b.id_tienda ? LockService.getScriptLock() : null;
  if (lock && !lock.tryLock(10000)) return err("La sucursal está actualizando existencias. Intenta nuevamente.");

  try {

    const sesion = obtenerSesionAdmin(b.token);

    if (!sesion.ok || (sesion.rol !== "master" && (!b.id_tienda || String(b.id_tienda) !== sesion.id_tienda))) {
      return err("No puedes modificar el inventario de otra sucursal");
    }

    if (b.id_tienda) {

      const sh = SH_INV();
      const data = sh.getDataRange().getValues();

      for (let i = 1; i < data.length; i++) {

        if (
          data[i][0] === b.id_tienda &&
          data[i][1] === b.id_producto
        ) {

          const tieneCantidad = data[i][3] !== "" && data[i][3] !== null;
          const disponible = Boolean(b.disponible);

          if (tieneCantidad) {
            const cantidadActual = Math.max(0, Math.floor(safeNumber(data[i][3])));
            sh.getRange(i + 1, 3, 1, 3).setValues([[
              disponible,
              disponible ? Math.max(1, cantidadActual) : 0,
              new Date()
            ]]);
          } else {
            sh.getRange(i + 1, 3, 1, 3).setValues([[
              disponible,
              "",
              new Date()
            ]]);
          }

          CacheService
            .getScriptCache()
            .remove("catalogo_publico");

          SpreadsheetApp.flush();
          marcarAvisosListosPorInventario(
            String(b.id_tienda),
            String(b.id_producto)
          );

          return ok({
            id_tienda: b.id_tienda,
            id_producto: b.id_producto,
            disponible: b.disponible
          });
        }
      }

      sh.appendRow([
        b.id_tienda,
        b.id_producto,
        Boolean(b.disponible),
        Boolean(b.disponible) ? 1 : 0,
        new Date(),
        sesion.id_usuario || "MASTER",
        sesion.nombre_usuario || "Karla"
      ]);

      CacheService
        .getScriptCache()
        .remove("catalogo_publico");

      SpreadsheetApp.flush();
      marcarAvisosListosPorInventario(
        String(b.id_tienda),
        String(b.id_producto)
      );

      return ok({
        id_tienda: b.id_tienda,
        id_producto: b.id_producto,
        disponible: b.disponible
      });
    }

    const sh = SH_CAT();
    const data = sh.getDataRange().getValues();

    for (let i = DATA_ROW - 1; i < data.length; i++) {

      if (data[i][0] === b.id_producto) {

        sh.getRange(i + 1, 6)
          .setValue(Boolean(b.disponible));

        CacheService
          .getScriptCache()
          .remove("catalogo_publico");

        return ok({
          id_producto: b.id_producto,
          disponible: b.disponible
        });
      }
    }

    return err("Producto no encontrado");

  } catch (error) {

    logEvent("ERROR_DISPONIBLE", b, error.toString());

    return err("Error actualizando producto");
  } finally {
    if (lock) lock.releaseLock();
  }
}

function fechaLocalInventario(valor) {
  if (!valor) return "";

  if (Object.prototype.toString.call(valor) === "[object Date]") {
    return Utilities.formatDate(valor, TZ, "yyyy-MM-dd");
  }

  const texto = String(valor).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) return texto;

  const fecha = new Date(valor);
  return isNaN(fecha.getTime())
    ? texto
    : Utilities.formatDate(fecha, TZ, "yyyy-MM-dd");
}

const COLUMNAS_APERTURA = [
  "Fecha", "ID_Tienda", "Nombre_Tienda", "ID_Usuario",
  "Nombre_Usuario", "Fecha_Hora_Confirmacion", "Productos_Capturados",
  "Estado", "ID_Conteo", "Detalle_Conteo_JSON", "Control_Conteo_JSON"
];
const COLUMNAS_REVISION = [
  "Fecha", "ID_Tienda", "Nombre_Tienda", "ID_Usuario",
  "Nombre_Usuario", "Fecha_Hora_Revision", "Productos_Verificados",
  "Observaciones", "Estado", "ID_Conteo", "Detalle_Conteo_JSON", "Control_Conteo_JSON"
];
const COLUMNAS_INCIDENCIA = [
  "ID_Incidencia", "Fecha", "ID_Tienda", "Nombre_Tienda",
  "ID_Usuario", "Nombre_Usuario", "ID_Producto", "Nombre_Producto",
  "Cantidad_Sistema", "Cantidad_Observada", "Diferencia",
  "Observaciones", "Fecha_Hora_Reporte", "Estado", "Control_Conteo_JSON"
];

function productosParaConteo(catalogo) {
  return catalogo.filter(p => !safeBoolean(p.pedido_especial) && p.categoria !== "PedEsp");
}

function versionExistencias(existencias) {
  const filas = existencias.map(p => [String(p.id_producto), p.cantidad, p.disponible, p.fecha_actualizacion]);
  filas.sort((a, b) => a[0].localeCompare(b[0]));
  return hashAccessToken(JSON.stringify(filas), "conteo-existencias");
}

function detalleConteoInventario(celda) {
  try {
    const detalle = JSON.parse(celda || "[]");
    return Array.isArray(detalle) ? detalle : [];
  } catch (_) {
    return [];
  }
}

function controlConteoInventario(celda) {
  try {
    const control = JSON.parse(celda || "{}");
    return control && typeof control === "object" && !Array.isArray(control) ? control : {};
  } catch (_) {
    return {};
  }
}

function asegurarHojasInventarioTurnos() {
  if (!SH_REV()) {
    asegurarHojaMigracion("Revisiones_Inventario", 1, COLUMNAS_REVISION);
  }

  if (!SH_INC()) {
    asegurarHojaMigracion("Incidencias_Inventario", 1, COLUMNAS_INCIDENCIA);
  }
}

function leerAperturasInventario(idTienda) {
  const sh = SH_APE();
  if (!sh) return [];
  return sh.getDataRange().getValues().slice(1).filter(row =>
    row[0] && row[1] && (!idTienda || String(row[1]) === idTienda)
  ).map(row => ({
    fecha: fechaLocalInventario(row[0]),
    id_tienda: String(row[1]),
    nombre_tienda: String(row[2] || ""),
    id_usuario: String(row[3] || ""),
    nombre_usuario: String(row[4] || ""),
    fecha_hora_confirmacion: row[5] || "",
    productos_capturados: safeNumber(row[6]),
    estado: String(row[7] || "Completa"),
    id_conteo: String(row[8] || ""),
    tipo: "apertura",
    detalle: detalleConteoInventario(row[9]),
    control: controlConteoInventario(row[10])
  }));
}

function leerAperturaInventario(idTienda, fecha = fechaLocalInventario(new Date())) {
  return leerAperturasInventario(idTienda).filter(item => item.fecha === fecha).pop() || null;
}

function leerRevisionesInventario(idTienda, fecha) {
  const sh = SH_REV();
  if (!sh) return [];
  const data = sh.getDataRange().getValues();

  return data.slice(1).filter(row =>
    row[0] && row[1] && (!fecha || fechaLocalInventario(row[0]) === fecha) &&
    (!idTienda || String(row[1]) === idTienda)
  ).map(row => ({
    fecha: fechaLocalInventario(row[0]),
    id_tienda: String(row[1] || ""),
    nombre_tienda: String(row[2] || ""),
    id_usuario: String(row[3] || ""),
    nombre_usuario: String(row[4] || ""),
    fecha_hora_revision: row[5] || "",
    productos_verificados: safeNumber(row[6]),
    observaciones: String(row[7] || ""),
    estado: String(row[8] || "Confirmada"),
    id_conteo: String(row[9] || ""),
    detalle: detalleConteoInventario(row[10]),
    control: controlConteoInventario(row[11]),
    tipo: controlConteoInventario(row[11]).tipo || (row[9] ? "turno" : "revision")
  }));
}

function leerIncidenciasInventario(idTienda, fecha) {
  const sh = SH_INC();
  if (!sh) return [];
  const data = sh.getDataRange().getValues();

  return data.slice(1).filter(row =>
    row[0] && row[2] && (!fecha || fechaLocalInventario(row[1]) === fecha) &&
    (!idTienda || String(row[2]) === idTienda)
  ).map(row => ({
    id_incidencia: String(row[0] || ""),
    fecha: fechaLocalInventario(row[1]),
    id_tienda: String(row[2] || ""),
    nombre_tienda: String(row[3] || ""),
    id_usuario: String(row[4] || ""),
    nombre_usuario: String(row[5] || ""),
    id_producto: String(row[6] || ""),
    nombre_producto: String(row[7] || ""),
    cantidad_sistema: safeNumber(row[8]),
    cantidad_observada: safeNumber(row[9]),
    diferencia: safeNumber(row[10]),
    observaciones: String(row[11] || ""),
    fecha_hora_reporte: row[12] || "",
    estado: String(row[13] || "Pendiente"),
    control: controlConteoInventario(row[14]),
    tipo: "incidencia"
  }));
}

function horaConteo(item) {
  return item.fecha_hora_confirmacion || item.fecha_hora_revision || item.fecha_hora_reporte || item.fecha;
}

function construirEstadoInventarioDiario(idTienda, sesion, fecha = fechaLocalInventario(new Date())) {
  const aperturas = leerAperturasInventario(idTienda).filter(item => item.fecha <= fecha);
  const revisiones = leerRevisionesInventario(idTienda).filter(item => item.fecha <= fecha);
  const apertura = aperturas.filter(item => item.fecha === fecha).pop() || null;
  const delDia = revisiones.filter(item => item.fecha === fecha);
  const ultimaApertura = aperturas.pop();
  const ultimaRevision = revisiones.filter(item => item.id_conteo).pop();
  const ultimoConteo = ultimaRevision && (!ultimaApertura || new Date(horaConteo(ultimaRevision)) >= new Date(horaConteo(ultimaApertura)))
    ? ultimaRevision : ultimaApertura;
  const turnoPropio = Boolean(apertura && ultimoConteo?.fecha === fecha && ultimoConteo.tipo !== "cierre" &&
    ultimoConteo.id_usuario === sesion.id_usuario);

  return {
    fecha,
    apertura_hoy: apertura,
    revisiones_hoy: delDia,
    revision_usuario_hoy: delDia.some(item =>
      item.id_usuario === String(sesion.id_usuario || "")
    ),
    conteo_pendiente: !apertura ? "apertura" : turnoPropio ? "" : "turno",
    puede_cerrar_turno: turnoPropio && sesion.rol === "tienda",
    referencia_conteo: ultimoConteo ? ultimoConteo.id_conteo || `apertura-${ultimoConteo.fecha}` : "",
    ultimo_conteo: ultimoConteo || null,
    incidencias_hoy: leerIncidenciasInventario(idTienda, fecha)
  };
}

function diferenciaDeConteo(p) {
  return p.cantidad_sistema != null && p.cantidad !== p.cantidad_sistema;
}

function respuestaConteoInventario(idTienda, detalle, tipo) {
  return ok({
    id_tienda: idTienda,
    tipo_conteo: tipo,
    productos_capturados: detalle.length,
    apertura_completa: true,
    diferencias: detalle.filter(diferenciaDeConteo).length
  });
}

function aplicarConteoApertura(ficha, detalle, ahora, sesion) {
  const sh = SH_INV();
  const rangoStock = sh.getDataRange();
  const datos = rangoStock.getValues();
  const formulas = rangoStock.getFormulas();
  const filas = new Map();
  datos.slice(1).forEach((row, i) => {
    if (String(row[0]) === ficha[1]) filas.set(String(row[1]), i + 2);
  });
  const apertura = SH_APE()?.getLastColumn() >= COLUMNAS_APERTURA.length
    ? SH_APE()
    : asegurarHojaMigracion("Aperturas_Diarias", 1, COLUMNAS_APERTURA);
  const filaApertura = apertura.getLastRow() + 1;
  const filaNueva = sh.getLastRow() + 1;
  const nuevas = [];
  const restaurar = [];
  let rangoNuevo;
  let guardaApertura = false;

  try {
    detalle.forEach(p => {
      const fila = filas.get(String(p.id_producto));
      const valores = [p.cantidad > 0, p.cantidad, ahora, sesion.id_usuario, sesion.nombre_usuario];
      if (fila) {
        const rango = sh.getRange(fila, 3, 1, valores.length);
        const anterior = valores.map((_, i) => formulas[fila - 1][i + 2] || (datos[fila - 1][i + 2] ?? ""));
        restaurar.push({ rango, anterior });
        rango.setValues([valores]);
      } else {
        nuevas.push([ficha[1], p.id_producto, ...valores]);
      }
    });
    if (nuevas.length) {
      const ultima = filaNueva + nuevas.length - 1;
      if (sh.getMaxRows() < ultima) sh.insertRowsAfter(sh.getMaxRows(), ultima - sh.getMaxRows());
      rangoNuevo = sh.getRange(filaNueva, 1, nuevas.length, nuevas[0].length);
      rangoNuevo.setValues(nuevas);
    }
    guardaApertura = true;
    apertura.appendRow(ficha);
    SpreadsheetApp.flush();
  } catch (error) {
    if (guardaApertura && apertura.getLastRow() >= filaApertura) {
      apertura.getRange(filaApertura, 1, 1, ficha.length).clearContent();
    }
    if (rangoNuevo) rangoNuevo.clearContent();
    restaurar.forEach(({ rango, anterior }) => rango.setValues([anterior]));
    SpreadsheetApp.flush();
    throw error;
  }
}

function motivoDiferenciaInventario(item, incluirMermas = true) {
  const motivo = item?.motivo === "antiguedad" ? "caducidad" : item?.motivo;
  if (incluirMermas && ["dano", "caducidad"].includes(motivo)) return { motivo, explicacion: "" };
  const explicacion = String(item?.explicacion || "").trim();
  return motivo === "otro" && explicacion && explicacion.length <= 500 ? { motivo, explicacion } : null;
}

function prepararDetalleConteo(catalogo, cantidades, stockTienda, ultimoConteo, tipo, soloApertura) {
  const existencias = new Map(stockTienda.map(item => [String(item.id_producto), item.cantidad]));
  const previo = new Map((ultimoConteo?.detalle || []).map(p => [String(p.id_producto), p]));
  return catalogo.map(producto => {
    const id = String(producto.id);
    const cantidad = cantidades.get(id).cantidad;
    const stock = existencias.get(id) ?? null;
    const anterior = previo.get(id);
    const referencia = anterior && (anterior.stock_despues !== undefined ? anterior.stock_despues :
      ultimoConteo.tipo === "apertura" ? anterior.cantidad : anterior.cantidad_sistema);
    let esperado = null;
    if (!soloApertura && ultimoConteo) {
      esperado = anterior && referencia != null && stock != null
        ? anterior.cantidad + stock - referencia
        : tipo === "apertura" ? null : stock;
    }
    return {
      id_producto: producto.id,
      nombre_producto: producto.nombre,
      cantidad,
      cantidad_sistema: esperado,
      stock_despues: tipo === "apertura" ? cantidad : stock
    };
  });
}

function guardarConteoInventario(b, soloApertura) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return err("Otra operación está actualizando las existencias. Intenta nuevamente.");

  try {
    const sesion = obtenerSesionAdmin(b.token);
    const idTienda = sesion.rol === "master" ? String(b.id_tienda || "") : sesion.id_tienda;
    const tienda = idTienda && leerTiendas().find(t => t.id_tienda === idTienda);
    if (!sesion.ok || !tienda || (b.id_tienda && b.id_tienda !== idTienda)) return err("Sucursal no autorizada");

    const ahora = new Date();
    const fecha = fechaLocalInventario(ahora);
    const estado = construirEstadoInventarioDiario(idTienda, sesion, fecha);
    const tipo = soloApertura ? "apertura" : b.tipo === "cierre" ? "cierre" : estado.conteo_pendiente;
    const permitido = tipo === "cierre" ? estado.puede_cerrar_turno : Boolean(estado.conteo_pendiente);
    const idConteo = soloApertura ? Utilities.getUuid() : b.id_conteo;

    if (soloApertura && estado.apertura_hoy) {
      return err("El inventario de apertura ya fue confirmado hoy", {
        codigo: "APERTURA_YA_CONFIRMADA",
        apertura: estado.apertura_hoy
      });
    }

    if (!soloApertura) {
      if (typeof idConteo !== "string" || !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(idConteo)) {
        return err("Abre de nuevo la pantalla del conteo");
      }
      const anterior = [estado.apertura_hoy, ...estado.revisiones_hoy].find(item => item?.id_conteo === idConteo);
      if (anterior) {
        if (anterior.id_usuario !== sesion.id_usuario) return err("El registro pertenece a otra empleada");
        return respuestaConteoInventario(idTienda, anterior.detalle, anterior.tipo);
      }
      if (b.fecha !== fecha || b.referencia_conteo !== estado.referencia_conteo || !permitido || (b.tipo && b.tipo !== tipo)) {
        return err("Cambió el turno o la fecha. Revisa el conteo actual.", { codigo: "CONTEO_DESACTUALIZADO" });
      }
    }

    const productos = Array.isArray(b.productos) ? b.productos : [];
    const catalogo = productosParaConteo(leerCatalogo()).filter(p => !soloApertura || p.disponible === true);
    const cantidades = new Map();
    for (const item of productos) {
      const id = String(item?.id_producto || item?.id || "");
      const cantidad = item?.cantidad;
      if (!id || cantidades.has(id) || !Number.isSafeInteger(cantidad) || cantidad < 0) {
        return err("Captura una cantidad entera por producto, incluso si es cero");
      }
      cantidades.set(id, item);
    }
    if (!catalogo.length || catalogo.some(p => !cantidades.has(String(p.id))) ||
        (!soloApertura && cantidades.size !== catalogo.length)) {
      return err("Revisa la lista y captura todos los productos", { codigo: "CATALOGO_ACTUALIZADO" });
    }

    const stockTienda = leerInventario().filter(item => item.id_tienda === idTienda);
    if (!soloApertura && b.version_existencias !== versionExistencias(stockTienda)) {
      return err("Hubo movimientos en las existencias mientras contabas", { codigo: "EXISTENCIAS_ACTUALIZADAS" });
    }
    const anterior = estado.ultimo_conteo;
    const control = {
      tipo,
      referencia: !soloApertura && anterior ? {
        id_conteo: anterior.id_conteo,
        tipo: anterior.tipo,
        nombre_usuario: anterior.nombre_usuario,
        hora: horaConteo(anterior)
      } : null,
      falta_cierre: !soloApertura && tipo !== "cierre" && Boolean(anterior?.id_conteo && anterior.tipo !== "cierre")
    };
    const detalle = prepararDetalleConteo(catalogo, cantidades, stockTienda, anterior, tipo, soloApertura);
    const diferencias = detalle.filter(diferenciaDeConteo);
    for (const producto of diferencias) {
      const motivo = motivoDiferenciaInventario(cantidades.get(String(producto.id_producto)));
      if (motivo) Object.assign(producto, motivo);
    }
    if (diferencias.some(p => !p.motivo)) {
      return err("Indica el motivo de cada diferencia", { codigo: "MOTIVOS_PENDIENTES", diferencias, referencia: control.referencia });
    }
    const ficha = [fecha, idTienda, tienda.nombre, sesion.id_usuario, sesion.nombre_usuario, ahora, detalle.length];
    const registro = [idConteo, JSON.stringify(detalle), JSON.stringify(control)];
    if (tipo === "apertura") {
      aplicarConteoApertura([...ficha, "Completa", ...registro], detalle, ahora, sesion);
      try {
        CacheService.getScriptCache().remove("catalogo_publico");
        marcarAvisosListosPorInventario(idTienda);
      } catch (error) {
        logEvent("ERROR_AVISOS_APERTURA", { id_tienda: idTienda }, error.toString());
      }
    } else {
      const revisiones = SH_REV()?.getLastColumn() >= COLUMNAS_REVISION.length
        ? SH_REV()
        : asegurarHojaMigracion("Revisiones_Inventario", 1, COLUMNAS_REVISION);
      revisiones.appendRow([...ficha, "", "Confirmada", ...registro]);
      SpreadsheetApp.flush();
    }
    logEvent(tipo === "apertura" ? "INVENTARIO_DIARIO" : tipo === "cierre" ? "CIERRE_INVENTARIO" : "REVISION_INVENTARIO", {
      id_tienda: idTienda,
      id_usuario: sesion.id_usuario,
      id_conteo: idConteo,
      productos: detalle.length
    });
    return respuestaConteoInventario(idTienda, detalle, tipo);
  } catch (error) {
    logEvent("ERROR_CONTEO_INVENTARIO", { id_conteo: b.id_conteo }, error.toString());
    return err("No se pudo guardar el conteo. Intenta nuevamente.");
  } finally {
    lock.releaseLock();
  }
}

function confirmarRevisionInventario(b) {
  try {
    asegurarHojasInventarioTurnos();
    const sesion = obtenerSesionAdmin(b.token);
    const idTienda = sesion.rol === "master"
      ? String(b.id_tienda || "")
      : sesion.id_tienda;

    if (!idTienda) return err("Sucursal requerida");
    if (!leerAperturaInventario(idTienda)) {
      return err("Primero debe confirmarse el inventario de apertura");
    }

    const revisiones = leerRevisionesInventario(idTienda, fechaLocalInventario(new Date()));
    const existente = revisiones.find(item =>
      item.id_usuario === String(sesion.id_usuario || "")
    );

    if (existente) {
      return ok({ revision: existente, ya_confirmada: true });
    }

    const ahora = new Date();
    const tienda = leerTiendas().find(t => t.id_tienda === idTienda);
    const productosVerificados = leerCatalogo().filter(p =>
      p.disponible === true &&
      p.pedido_especial !== true &&
      p.categoria !== "PedEsp"
    ).length;

    SH_REV().appendRow([
      Utilities.formatDate(ahora, TZ, "yyyy-MM-dd"),
      idTienda,
      tienda ? tienda.nombre : idTienda,
      sesion.id_usuario || "MASTER",
      sesion.nombre_usuario || "Karla",
      ahora,
      productosVerificados,
      String(b.observaciones || "").trim().slice(0, 500),
      "Confirmada"
    ]);

    logEvent("REVISION_INVENTARIO", {
      id_tienda: idTienda,
      id_usuario: sesion.id_usuario,
      productos: productosVerificados
    });

    return ok({ revision_confirmada: true });
  } catch (error) {
    logEvent("ERROR_REVISION_INVENTARIO", b, error.toString());
    return err("Error registrando la revisión", { detail: error.toString() });
  }
}

function reportarInconsistenciaInventario(b) {
  try {
    asegurarHojasInventarioTurnos();
    const sesion = obtenerSesionAdmin(b.token);
    const idTienda = sesion.rol === "master"
      ? String(b.id_tienda || "")
      : sesion.id_tienda;
    const idProducto = String(b.id_producto || "").trim();
    const cantidadObservada = b.cantidad_observada;

    if (!idTienda || !idProducto) {
      return err("Sucursal y producto requeridos");
    }
    if (!Number.isSafeInteger(cantidadObservada) || cantidadObservada < 0) {
      return err("Indica cuántas piezas observaste");
    }

    if (!leerAperturaInventario(idTienda)) {
      return err("Primero debe confirmarse el inventario de apertura");
    }

    const producto = leerCatalogo().find(p => p.id === idProducto);
    const inventario = leerInventario().find(item =>
      item.id_tienda === idTienda && item.id_producto === idProducto
    );

    if (!producto || !inventario) {
      return err("Producto no encontrado en el inventario de la sucursal");
    }

    const cantidadSistema = Math.max(0, Math.floor(safeNumber(inventario.cantidad)));
    const diferencia = cantidadObservada - cantidadSistema;
    const control = b.motivo === undefined ? {} : motivoDiferenciaInventario(b, diferencia < 0);
    if (b.motivo !== undefined && (diferencia === 0 || !control)) {
      return err(diferencia === 0 ? "El conteo coincide con las existencias" : "Indica el motivo de la diferencia");
    }
    const ahora = new Date();
    const tienda = leerTiendas().find(t => t.id_tienda === idTienda);
    const idIncidencia = "INC-" + Utilities.getUuid().slice(0, 8).toUpperCase();
    const incidencias = SH_INC().getLastColumn() >= COLUMNAS_INCIDENCIA.length
      ? SH_INC()
      : asegurarHojaMigracion("Incidencias_Inventario", 1, COLUMNAS_INCIDENCIA);

    incidencias.appendRow([
      idIncidencia,
      Utilities.formatDate(ahora, TZ, "yyyy-MM-dd"),
      idTienda,
      tienda ? tienda.nombre : idTienda,
      sesion.id_usuario || "MASTER",
      sesion.nombre_usuario || "Karla",
      idProducto,
      producto.nombre,
      cantidadSistema,
      cantidadObservada,
      diferencia,
      b.motivo === undefined ? String(b.observaciones || "").trim().slice(0, 500) : "",
      ahora,
      "Pendiente",
      JSON.stringify(control)
    ]);

    logEvent("INCIDENCIA_INVENTARIO", {
      id_incidencia: idIncidencia,
      id_tienda: idTienda,
      id_usuario: sesion.id_usuario,
      id_producto: idProducto,
      cantidad_sistema: cantidadSistema,
      cantidad_observada: cantidadObservada
    });

    return ok({
      id_incidencia: idIncidencia,
      diferencia
    });
  } catch (error) {
    logEvent("ERROR_INCIDENCIA_INVENTARIO", b, error.toString());
    return err("Error registrando la inconsistencia", { detail: error.toString() });
  }
}

function diferenciasPendientesInventario() {
  const conteos = [...leerAperturasInventario(), ...leerRevisionesInventario()]
    .filter(item => item.id_conteo && !item.control.revision && (item.control.falta_cierre || item.detalle.some(diferenciaDeConteo)))
    .map(item => ({ ...item, detalle: item.detalle.filter(diferenciaDeConteo) }));
  const reportes = leerIncidenciasInventario().filter(item => item.diferencia && !item.control.revision && item.estado === "Pendiente");
  return [...conteos, ...reportes].sort((a, b) => new Date(horaConteo(b)) - new Date(horaConteo(a)));
}

function revisarDiferenciaInventario(b) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return err("Intenta confirmar la revisión nuevamente");
  try {
    const sesion = obtenerSesionAdmin(b.token);
    if (sesion.rol !== "master") return err("Revisión exclusiva del Master");
    const id = String(b.id_registro || "");
    if (!id) return err("Selecciona la diferencia que revisaste");
    const fuentes = [
      { hoja: "Aperturas_Diarias", columnas: COLUMNAS_APERTURA, id: 8, detalle: 9 },
      { hoja: "Revisiones_Inventario", columnas: COLUMNAS_REVISION, id: 9, detalle: 10 },
      { hoja: "Incidencias_Inventario", columnas: COLUMNAS_INCIDENCIA, id: 0 }
    ];
    for (const fuente of fuentes) {
      let sh = SS.getSheetByName(fuente.hoja);
      if (!sh) continue;
      const filas = sh.getDataRange().getValues();
      const i = filas.findIndex((fila, indice) => indice > 0 && String(fila[fuente.id]) === id);
      if (i < 0) continue;
      const fila = filas[i];
      const columna = fuente.columnas.length;
      const control = controlConteoInventario(fila[columna - 1]);
      if (control.revision) return ok({ ya_revisada: true });
      const pendiente = fuente.detalle === undefined
        ? safeNumber(fila[10]) !== 0 && String(fila[13] || "Pendiente") === "Pendiente"
        : control.falta_cierre || detalleConteoInventario(fila[fuente.detalle]).some(diferenciaDeConteo);
      if (!pendiente) return err("El registro no tiene diferencias pendientes");
      if (sh.getLastColumn() < columna) sh = asegurarHojaMigracion(fuente.hoja, 1, fuente.columnas);
      control.revision = { fecha_hora: new Date().toISOString(), id_usuario: sesion.id_usuario, nombre_usuario: sesion.nombre_usuario };
      sh.getRange(i + 1, columna).setValue(JSON.stringify(control));
      SpreadsheetApp.flush();
      return ok({ revisada: true });
    }
    return err("No encontramos ese registro de inventario");
  } finally {
    lock.releaseLock();
  }
}

// ════════════════════════════════════════════════════════════
// ACTUALIZAR PRODUCTO
// ════════════════════════════════════════════════════════════

function updateProducto(b) {

  try {

    const sh = SH_CAT();
    const data = sh.getDataRange().getValues();

    for (let i = DATA_ROW - 1; i < data.length; i++) {

      if (data[i][0] === b.id_producto) {

        if (b.nombre !== undefined) {
          sh.getRange(i + 1, 2).setValue(b.nombre);
        }

        if (b.categoria !== undefined) {
          sh.getRange(i + 1, 3).setValue(b.categoria);
        }

        if (b.linea !== undefined) {
          sh.getRange(i + 1, 4).setValue(b.linea);
        }

        if (b.precio !== undefined) {
          sh.getRange(i + 1, 5).setValue(safeNumber(b.precio));
        }

        if (b.disponible !== undefined) {
          sh.getRange(i + 1, 6).setValue(Boolean(b.disponible));
        }

        if (b.pedido_especial !== undefined) {
          sh.getRange(i + 1, 7).setValue(Boolean(b.pedido_especial));
        }

        if (b.delivery_ok !== undefined) {
          sh.getRange(i + 1, 8).setValue(Boolean(b.delivery_ok));
        }

        if (b.descripcion !== undefined) {
          sh.getRange(i + 1, 9).setValue(b.descripcion);
        }

        if (b.img_url !== undefined) {
          sh.getRange(i + 1, 10).setValue(b.img_url);
        }

        CacheService
          .getScriptCache()
          .remove("catalogo_publico");

        logEvent("PRODUCTO_ACTUALIZADO", b);

        return ok({
          id_producto: b.id_producto
        });
      }
    }

    return err("Producto no encontrado");

  } catch (error) {

    logEvent("ERROR_UPDATE_PRODUCTO", b, error.toString());

    return err("Error actualizando producto");
  }
}

// ════════════════════════════════════════════════════════════
// CREAR PRODUCTO
// ════════════════════════════════════════════════════════════

function crearProducto(b) {

  try {

    const sh = SH_CAT();

    if (!b.id_producto) {
      return err("ID requerido");
    }

    if (!b.nombre) {
      return err("Nombre requerido");
    }

    if (!b.categoria) {
      return err("Categoría requerida");
    }

    if (buscarProductoPorId(b.id_producto)) {
      return err("Ya existe un producto con ese ID");
    }

    sh.appendRow([
      b.id_producto,
      b.nombre || "",
      b.categoria || "",
      b.linea || "",
      safeNumber(b.precio),
      b.disponible !== false,
      Boolean(b.pedido_especial),
      b.delivery_ok !== false,
      b.descripcion || "",
      b.img_url || ""
    ]);

    CacheService
      .getScriptCache()
      .remove("catalogo_publico");

    logEvent("PRODUCTO_CREADO", b);

    return ok({
      id_producto: b.id_producto
    });

  } catch (error) {

    logEvent("ERROR_CREAR_PRODUCTO", b, error.toString());

    return err("Error creando producto");
  }
}

function buscarProductoPorId(idProducto) {

  const data = SH_CAT()
    .getDataRange()
    .getValues();

  for (let i = DATA_ROW - 1; i < data.length; i++) {

    if (data[i][0] === idProducto) {
      return true;
    }
  }

  return false;
}


// ════════════════════════════════════════════════════════════
// TIENDAS
// ════════════════════════════════════════════════════════════

const COLUMNA_FICHA_WEB_TIENDA = "Ficha_Web";
const CAMPOS_TIENDA = ["id_tienda", "nombre", "direccion", "lat", "lng", "whatsapp", "activa", "delivery_ok"];

function normalizarFichaSucursal(ficha, activa) {
  const orden = Number(ficha.orden);
  return {
    visible: ficha.visible === undefined ? safeBoolean(activa) : safeBoolean(ficha.visible),
    telefono: String(ficha.telefono || "").trim(),
    lunes_sabado: String(ficha.lunes_sabado || "").trim(),
    domingo: String(ficha.domingo || "").trim(),
    foto: String(ficha.foto || "").trim(),
    orden: Number.isInteger(orden) && orden > 0 ? orden : null
  };
}

function leerFichaSucursal(valor, activa) {
  let ficha = {};
  try {
    ficha = JSON.parse(valor) || {};
  } catch (_) {}
  return normalizarFichaSucursal(ficha, activa);
}

function asegurarColumnaFichaSucursal(sh, encabezados) {
  const existente = encabezados.indexOf(COLUMNA_FICHA_WEB_TIENDA) + 1;
  if (existente) return existente;

  const columna = Math.max(9, encabezados.length) + 1;
  const maxColumnas = sh.getMaxColumns();
  if (columna > maxColumnas) {
    sh.insertColumnsAfter(maxColumnas, columna - maxColumnas);
  }
  sh.getRange(1, columna).setValue(COLUMNA_FICHA_WEB_TIENDA);
  return columna;
}

function guardarTienda(b, esNueva) {
  const id = String(b.id_tienda || "").trim().toUpperCase();
  if (!id) return err("ID de tienda requerido");

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return err("Hay otra operación en curso. Intenta nuevamente.");
  try {
    const sh = SH_TIE();
    const data = sh.getDataRange().getValues();
    const indice = data.findIndex((fila, i) =>
      i > 0 && String(fila[0]).trim().toUpperCase() === id);
    if (esNueva && indice !== -1) return err("Ya existe una tienda con ese ID");
    if (!esNueva && indice === -1) return err("Tienda no encontrada");

    const anterior = esNueva ? [id, "", "", 0, 0, "", true, false] : data[indice];
    const campos = [
      anterior[0],
      b.nombre === undefined ? anterior[1] : String(b.nombre || "").trim(),
      b.direccion === undefined ? anterior[2] : String(b.direccion || "").trim(),
      b.lat === undefined ? anterior[3] : safeNumber(b.lat),
      b.lng === undefined ? anterior[4] : safeNumber(b.lng),
      b.whatsapp === undefined ? anterior[5] : String(b.whatsapp || "").trim(),
      b.activa === undefined ? anterior[6] : safeBoolean(b.activa),
      b.delivery_ok === undefined ? anterior[7] : safeBoolean(b.delivery_ok)
    ];
    if (!campos[1]) return err("Nombre requerido");
    if (safeBoolean(campos[6]) && (esNueva || b.activa !== undefined || b.whatsapp !== undefined)) {
      const digitos = String(campos[5]).replace(/\D/g, "");
      if (digitos.length < 10 || digitos.length > 15) {
        return err("Indica el WhatsApp que recibirá los pedidos web");
      }
    }

    let columnaFicha = 0;
    let ficha;
    if (b.ficha_web !== undefined) {
      const fichaAnterior = leerFichaSucursal(
        anterior[data[0].indexOf(COLUMNA_FICHA_WEB_TIENDA)], campos[6]);
      ficha = normalizarFichaSucursal({ ...fichaAnterior, ...b.ficha_web }, campos[6]);
      if (ficha.foto && !/^(?:\/pande\/[\w./-]+|https:\/\/[^\s\\]+)$/i.test(ficha.foto)) {
        return err("Usa una ruta /pande/ o un enlace HTTPS para la foto");
      }
      columnaFicha = asegurarColumnaFichaSucursal(sh, data[0]);
    }

    if (esNueva) {
      crearInventarioParaTienda(id);
      while (campos.length < columnaFicha) campos.push("");
      if (columnaFicha) campos[columnaFicha - 1] = JSON.stringify(ficha);
      sh.appendRow(campos);
    } else {
      const rango = sh.getRange(indice + 1, 1, 1, Math.max(8, columnaFicha));
      const formulas = rango.getFormulas()[0];
      const fila = rango.getValues()[0].map((valor, i) => formulas[i] || valor);
      // Conserva las fórmulas y columnas existentes, incluida la comisión.
      for (let i = 1; i < CAMPOS_TIENDA.length; i++) {
        if (b[CAMPOS_TIENDA[i]] !== undefined) fila[i] = campos[i];
      }
      if (columnaFicha) fila[columnaFicha - 1] = JSON.stringify(ficha);
      rango.setValues([fila]);
    }

    SpreadsheetApp.flush();
    logEvent(esNueva ? "TIENDA_CREADA" : "TIENDA_ACTUALIZADA", { id_tienda: campos[0] });
    return ok({ id_tienda: campos[0] });
  } catch (error) {
    logEvent("ERROR_GUARDAR_TIENDA", { id_tienda: id }, error.toString());
    return err("Error guardando tienda");
  } finally {
    lock.releaseLock();
  }
}

function crearInventarioParaTienda(idTienda) {
  const sh = SH_INV();
  const existentes = new Set(leerInventario()
    .filter(item => item.id_tienda === idTienda)
    .map(item => String(item.id_producto)));
  const filas = leerCatalogo()
    .filter(producto => !existentes.has(String(producto.id)))
    .map(producto => [idTienda, producto.id, false, 0]);
  if (!filas.length) return;

  const inicio = sh.getLastRow() + 1;
  const ultFila = inicio + filas.length - 1;
  const maxFilas = sh.getMaxRows();
  if (ultFila > maxFilas) sh.insertRowsAfter(maxFilas, ultFila - maxFilas);
  sh.getRange(inicio, 1, filas.length, 4).setValues(filas);
}

function minutosHoraPedido(hora) {
  const partes = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(hora);
  return partes ? Number(partes[1]) * 60 + Number(partes[2]) : NaN;
}

function franjaSucursal(texto) {
  const [apertura, cierre] = (texto || "08:00 a 21:00").split(/\s*(?:a|[-–—])\s*/i).map(minutosHoraPedido);
  return apertura < cierre ? [apertura, cierre] : null;
}

function horarioPedidosSucursal(ficha) {
  return {
    lunes_sabado: franjaSucursal(ficha.lunes_sabado),
    domingo: franjaSucursal(ficha.domingo),
    limite_envio: 20 * 60 + 30
  };
}

function validarHorarioPedido(tienda, fecha, hora, domicilio, ahora = new Date()) {
  const horario = horarioPedidosSucursal(tienda.ficha_web);
  const [hoy, horaLocal] = Utilities.formatDate(ahora, TZ, "yyyy-MM-dd HH:mm").split(" ");
  const inmediato = !fecha && !hora;
  const dia = inmediato ? hoy : fecha;
  const fechaUtc = new Date(dia + "T00:00:00Z");
  const minutos = minutosHoraPedido(inmediato ? horaLocal : hora);
  const datosHorario = { horario_pedidos: horario, hora_servidor: ahora.getTime() };

  if (!inmediato && (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || isNaN(fechaUtc.getTime()) ||
      fechaUtc.toISOString().slice(0, 10) !== fecha || !Number.isFinite(minutos))) {
    return err("Elige fecha y hora para programar el pedido.", { ...datosHorario, codigo: "HORARIO_PEDIDO_INVALIDO" });
  }

  const franja = fechaUtc.getUTCDay() === 0 ? horario.domingo : horario.lunes_sabado;
  const enHorario = franja && minutos >= franja[0] && minutos < franja[1] &&
    (!domicilio || minutos <= horario.limite_envio);
  if (inmediato) {
    return enHorario ? null : err("La sucursal está fuera del horario de atención inmediata. Elige fecha y hora.", {
      ...datosHorario, codigo: "SUCURSAL_FUERA_DE_HORARIO"
    });
  }

  if (!enHorario || fecha < hoy || (fecha === hoy && minutos <= minutosHoraPedido(horaLocal))) {
    return err("Elige una fecha y hora futuras dentro del horario de la sucursal.", {
      ...datosHorario, codigo: "HORARIO_PEDIDO_INVALIDO"
    });
  }
  return null;
}

function datosTiendasConFichas(incluirInactivas) {
  const sucursales = leerTiendas(true);
  return {
    tiendas: sucursales
      .filter(tienda => tienda.activa)
      .map(({ ficha_web, ...tienda }) => ({ ...tienda, horario_pedidos: horarioPedidosSucursal(ficha_web) })),
    sucursales: incluirInactivas
      ? sucursales
      : sucursales.filter(tienda => tienda.ficha_web.visible)
  };
}

// Ejecutar una vez desde el editor de Apps Script antes de publicar la vitrina.
function migrarFichasSucursales() {
  const fichas = [
    {
      id: "LAVIN",
      direccion: "Calle 30, Av. Andrés García Lavín 323 a-x 39 y 41, San Ramón Nte, 97117 Mérida, Yuc.",
      foto: "/pande/vitrina/sucursal-garcia-lavin.jpg",
      lunes_sabado: "08:00 a 21:00",
      domingo: "08:00 a 21:00",
      orden: 10
    },
    {
      id: "DZITYA",
      direccion: "Dzitya - Entronque Carretera Mérida Progreso, 97302 Mérida, Yuc.",
      foto: "/pande/vitrina/sucursal-dzitya.jpg",
      lunes_sabado: "09:00 a 20:00",
      domingo: "11:00 a 19:00",
      orden: 20
    },
    {
      id: "TEMOZON",
      direccion: "Av. Temozon 16, Temozon Norte, Temozón Nte, 97302 Mérida, Yuc.",
      foto: "/pande/vitrina/sucursal-temozon-norte.jpg",
      telefono: "529992419391",
      lunes_sabado: "08:00 a 21:00",
      domingo: "08:00 a 21:00",
      orden: 30
    }
  ];

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = SH_TIE();
    const data = sh.getDataRange().getValues();
    const sucursales = fichas.map(ficha => {
      const filas = data.flatMap((fila, indice) =>
        indice > 0 && String(fila[0]).trim().toUpperCase() === ficha.id ? [indice] : []);
      if (filas.length !== 1) throw new Error("Se esperaba una fila para " + ficha.id);
      return { ficha, indice: filas[0] };
    });
    const columna = asegurarColumnaFichaSucursal(sh, data[0]);
    const migradas = [];
    sucursales.forEach(({ ficha, indice }) => {
      const valores = data[indice];
      if (valores[columna - 1]) return;

      const fila = indice + 1;
      const direccion = String(valores[2] || "").trim();
      if (!direccion || /^pendiente$/i.test(direccion) ||
          (ficha.id === "TEMOZON" && /ubicaci[oó]n aproximada pendiente/i.test(direccion))) {
        sh.getRange(fila, 3).setValue(ficha.direccion);
      }
      if (ficha.id === "TEMOZON") {
        if (!valores[1] || /^temoz[oó]n$/i.test(String(valores[1]).trim())) {
          sh.getRange(fila, 2).setValue("Temozón Norte");
        }
        const lat = safeNumber(valores[3]);
        const lng = safeNumber(valores[4]);
        if ((!lat && !lng) || (lat === 21.0612 && lng === -89.6280271)) {
          sh.getRange(fila, 4, 1, 2).setValues([[21.0612023, -89.6277506]]);
        }
      }
      sh.getRange(fila, columna).setValue(JSON.stringify(
        normalizarFichaSucursal({ ...ficha, visible: true }, valores[6])));
      migradas.push(ficha.id);
    });
    SpreadsheetApp.flush();
    return { migradas };
  } finally {
    lock.releaseLock();
  }
}

// ════════════════════════════════════════════════════════════
// LECTURAS
// ════════════════════════════════════════════════════════════

function leerTiendas(conFicha = false) {
  const data = SH_TIE().getDataRange().getValues();
  const resultado = [];
  const columnaFicha = data[0].indexOf(COLUMNA_FICHA_WEB_TIENDA);
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const activa = safeBoolean(row[6]);
    if (!row[0] || (!conFicha && !activa)) continue;

    const tienda = {
      id_tienda: row[0],
      nombre: row[1],
      direccion: row[2],
      lat: safeNumber(row[3]),
      lng: safeNumber(row[4]),
      whatsapp: row[5],
      activa,
      delivery_ok: safeBoolean(row[7])
    };
    if (conFicha) tienda.ficha_web = leerFichaSucursal(row[columnaFicha], activa);
    resultado.push(tienda);
  }

  return resultado;
}

function leerInventario() {

  const data = SH_INV()
    .getDataRange()
    .getValues();

  const result = [];

  for (let i = 1; i < data.length; i++) {

    const row = data[i];

    if (!row[0] || !row[1]) continue;

    result.push({
      id_tienda: row[0],
      id_producto: row[1],
      disponible: row[3] === "" || row[3] === null
        ? safeBoolean(row[2])
        : safeNumber(row[3]) > 0,
      cantidad: row[3] === "" || row[3] === null
        ? null
        : safeNumber(row[3]),
      fecha_actualizacion: row[4] || "",
      id_usuario: row[5] || "",
      nombre_usuario: row[6] || ""
    });
  }

  return result;
}

function productoDisponibleEnTienda(idTienda, idProducto) {

  const data = SH_INV()
    .getDataRange()
    .getValues();

  for (let i = 1; i < data.length; i++) {

    const row = data[i];

    if (
      row[0] === idTienda &&
      row[1] === idProducto
    ) {
      return row[3] === "" || row[3] === null
        ? safeBoolean(row[2])
        : safeNumber(row[3]) > 0;
    }
  }

  return false;
}

function leerCatalogoPorTienda(idTienda) {

  const catalogo = leerCatalogoPublico();
  const inventario = leerInventario();

  return catalogo
    .filter(p =>
      p.pedido_especial !== true &&
      p.categoria !== "PedEsp"
    )
    .map(p => {
      const stock = inventario.find(item =>
        String(item.id_tienda) === String(idTienda) &&
        String(item.id_producto) === String(p.id)
      );

      return Object.assign({}, p, {
        disponible_en_tienda: Boolean(stock && stock.disponible === true)
      });
    });
}

function leerCatalogoPublico() {

  const data = SH_CAT()
    .getDataRange()
    .getValues();

  const result = [];

  for (let i = DATA_ROW - 1; i < data.length; i++) {

    const row = data[i];

    if (!row[0]) continue;
    if (row[5] !== true) continue;

    result.push({
      id: row[0],
      nombre: row[1],
      categoria: row[2],
      linea: row[3],
      precio: row[4],
      disponible: row[5],
      pedido_especial: row[6],
      delivery_ok: row[7],
      descripcion: row[8],
      img_url: row[9]
    });
  }

  return result;
}

function leerCatalogo() {

  const data = SH_CAT()
    .getDataRange()
    .getValues();

  const result = [];

  for (let i = DATA_ROW - 1; i < data.length; i++) {

    const row = data[i];

    if (!row[0]) continue;

    result.push({
      id: row[0],
      nombre: row[1],
      categoria: row[2],
      linea: row[3],
      precio: row[4],
      disponible: row[5],
      pedido_especial: row[6],
      delivery_ok: row[7],
      descripcion: row[8],
      img_url: row[9]
    });
  }

  return result;
}

function leerPedidos(fecha = null, estatusFiltro = null, incluirIdCliente = false) {

  const data = SH_PED()
    .getDataRange()
    .getValues();

  const result = [];

  for (let i = DATA_ROW - 1; i < data.length; i++) {

    const row = data[i];

    if (!row[0]) continue;

    if (fecha) {

      const fPedido = Utilities.formatDate(
        new Date(row[1]),
        TZ,
        "yyyy-MM-dd"
      );

      if (fPedido !== fecha) continue;
    }

    if (
      estatusFiltro &&
      !estatusFiltro.includes(row[14])
    ) continue;

    result.push(datosPedidoDesdeFila_(row, incluirIdCliente));
  }

  return result;
}

function datosPedidoDesdeFila_(row, incluirIdCliente = false) {
  return {
    id_pedido: row[0],
    ...(incluirIdCliente ? { id_cliente: row[2] } : {}),
    fecha_pedido: row[1],
    nombre_cliente: row[3],
    sucursal: row[4],
    tipo_entrega: row[5],
    direccion_entrega: row[6],
    productos: row[7],
    total: row[11],
    metodo_pago: row[12],
    estatus_pago: row[13],
    estatus_pedido: row[14],
    id_tienda: row[24],
    nombre_tienda: row[25],
    fecha_entrega: row[26],
    hora_entrega: row[27],
    es_programado: row[28],
    es_personalizado: row[29],
    anticipo_requerido: row[30],
    anticipo_pagado: row[31],
    costo_envio_estimado: row[32],
    ubicacion_url: row[33],
    nombre_receptor: row[34],
    distancia_envio_km: row[35],
    envio_sujeto_confirmacion: safeBoolean(row[36]),
    id_tienda_salida_interna: row[37],
    nombre_tienda_salida_interna: row[38]
  };
}

function leerHistorial7Dias() {

  return leerHistorialDias(7);
}

function leerHistorialDias(dias) {

  const data = SH_PED()
    .getDataRange()
    .getValues();

  const result = [];

  const ahora = new Date();
  const limite = new Date();
  limite.setDate(ahora.getDate() - Math.max(1, safeNumber(dias)));

  for (let i = DATA_ROW - 1; i < data.length; i++) {

    const row = data[i];

    if (!row[0]) continue;
    if (!row[1]) continue;

    const fechaPedido = new Date(row[1]);

    if (fechaPedido < limite) continue;

    result.push({
      id_pedido: row[0],
      fecha_pedido: row[1],
      nombre_cliente: row[3],
      sucursal: row[4],
      tipo_entrega: row[5],
      direccion_entrega: row[6],
      productos: row[7],
      total: row[11],
      metodo_pago: row[12],
      estatus_pago: row[13],
      estatus_pedido: row[14],
      id_tienda: row[24],
      nombre_tienda: row[25],
      fecha_entrega: row[26],
      hora_entrega: row[27],
      es_programado: row[28],
      es_personalizado: row[29],
      anticipo_requerido: row[30],
      anticipo_pagado: row[31],
      costo_envio_estimado: row[32],
      ubicacion_url: row[33],
      nombre_receptor: row[34],
      distancia_envio_km: row[35],
      envio_sujeto_confirmacion: safeBoolean(row[36]),
      id_tienda_salida_interna: row[37],
      nombre_tienda_salida_interna: row[38],
      anulado_por: row[39],
      motivo_anulacion: row[40],
      fecha_anulacion: row[41],
      usuario_ultimo_cambio: row[42]
    });
  }

  return result.reverse();
}

function responderAccesoPorSid(params) {

  const callback = params.callback || "";
  const sid = String(params.pande_sid || "").trim();

  const respuesta = buscarAccesoPorSid(sid);

  if (callback) {
    return ContentService
      .createTextOutput(
        callback + "(" + JSON.stringify(respuesta) + ")"
      )
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }

  return json(respuesta);
}

function buscarAccesoPorSid(sid) {

  if (!sid) {
    return {
      ok: false,
      error: "SID requerido"
    };
  }

  const sh =
    SpreadsheetApp
      .getActiveSpreadsheet()
      .getSheetByName("accesos");

  if (!sh) {
    return {
      ok: false,
      error: "Hoja accesos no encontrada"
    };
  }

  const data = sh.getDataRange().getValues();

  if (data.length < 2) {
    return {
      ok: false,
      error: "No hay accesos registrados"
    };
  }

  const headers =
    data[0].map(h => String(h).trim());

  const col = name =>
    headers.indexOf(name);

  const cSid = col("sid");
  const cNombre = col("nombre_original");
  const cTelefono = col("telefono");
  const cEstatus = col("estatus");
  const cVencimiento = col("fecha_vencimiento");
  const cUltimoAcceso = col("fecha_ultimo_acceso");

  if (cSid === -1) {
    return {
      ok: false,
      error: "Columna sid no encontrada"
    };
  }

  for (let i = 1; i < data.length; i++) {

    const row = data[i];

    if (String(row[cSid]).trim() !== sid) {
      continue;
    }

    const estatus =
      cEstatus >= 0
        ? String(row[cEstatus]).trim().toLowerCase()
        : "activo";

    if (estatus && estatus !== "activo") {
      return {
        ok: false,
        error: "Acceso inactivo",
        sid,
        estatus
      };
    }

if (cVencimiento >= 0) {
  const nuevoVencimiento =
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  sh.getRange(i + 1, cVencimiento + 1)
    .setValue(nuevoVencimiento);

  row[cVencimiento] = nuevoVencimiento;
}

    if (cUltimoAcceso >= 0) {
      sh.getRange(i + 1, cUltimoAcceso + 1)
        .setValue(new Date());
    }

    const nombreCompleto =
      cNombre >= 0
        ? String(row[cNombre] || "").trim()
        : "";

    const primerNombre =
      nombreCompleto.split(" ")[0] || nombreCompleto;

    return {
      ok: true,
      sid,
      nombre: primerNombre,
      nombre_completo: nombreCompleto,
      telefono: cTelefono >= 0
        ? normalizePhone(row[cTelefono])
        : "",
      estatus: "activo",
      fecha_vencimiento: cVencimiento >= 0 && row[cVencimiento]
        ? new Date(row[cVencimiento]).toISOString()
        : ""
    };
  }

  return {
    ok: false,
    error: "SID no encontrado",
    sid
  };
}

function leerClientes() {

  const data = SH_CLI()
    .getDataRange()
    .getValues();

  const result = [];

  for (let i = DATA_ROW - 1; i < data.length; i++) {

    const row = data[i];

    if (!row[0]) continue;

    result.push({
      id_cliente: row[0],
      nombre: row[1],
      telefono: row[2],
      colonia: row[4],
      sucursal_pref: row[6],
      perfil_dieta: row[7]
    });
  }

  return result;
}

// ════════════════════════════════════════════════════════════
// HELPERS
// ════════════════════════════════════════════════════════════

function buscarClientePorTel(tel) {

  const telefono = normalizePhone(tel);
  if (!telefono) return null;

  const data = SH_CLI()
    .getDataRange()
    .getValues();

  for (let i = DATA_ROW - 1; i < data.length; i++) {

    const t = normalizePhone(data[i][2]);

    if (data[i][0] && t === telefono) {
      return data[i][0];
    }
  }

  return null;
}

function buscarFilaPedido(idPedido) {
  const hoja = SH_PED();
  const cantidad = hoja.getLastRow() - DATA_ROW + 1;
  if (cantidad < 1) return null;
  const indice = hoja.getRange(DATA_ROW, 1, cantidad, 1).getValues().findIndex(([folio]) => folio === idPedido);
  return indice < 0 ? null : DATA_ROW + indice;
}

function actualizarCampoCliente(idCliente, col, valor) {

  const sh = SH_CLI();

  const data = sh
    .getDataRange()
    .getValues();

  for (let i = DATA_ROW - 1; i < data.length; i++) {

    if (data[i][0] === idCliente) {

      sh.getRange(i + 1, col)
        .setValue(valor);

      return;
    }
  }
}

function actualizarFechaCompra(idCliente) {

  const sh = SH_CLI();

  const data = sh
    .getDataRange()
    .getValues();

  for (let i = DATA_ROW - 1; i < data.length; i++) {

    if (
      data[i][0] === idCliente &&
      !data[i][11]
    ) {

      sh.getRange(i + 1, 12)
        .setValue(new Date());

      return;
    }
  }
}

// ════════════════════════════════════════════════════════════
// ZONAS / SUCURSALES
// ════════════════════════════════════════════════════════════

function inferirZona(colonia) {

  if (!colonia) return "Centro";

  const c = colonia.toLowerCase();

  const NORTE = [
    "temozon",
    "montebello",
    "altabrisa",
    "dzitya",
    "cholul",
    "cabo norte",
    "country"
  ];

  const SUR = [
    "brisas",
    "san jose",
    "centro",
    "garcia gineres"
  ];

  if (NORTE.some(z => c.includes(z))) {
    return "Norte";
  }

  if (SUR.some(z => c.includes(z))) {
    return "Sur";
  }

  return "Centro";
}

function inferirSucursal(colonia) {

  if (!colonia) return "Lavin";

  const c = colonia.toLowerCase();

  const DZITYA = [
    "dzitya",
    "temozon",
    "tamanché",
    "cabo norte"
  ];

  if (DZITYA.some(z => c.includes(z))) {
    return "Dzitya";
  }

  return "Lavin";
}

// ════════════════════════════════════════════════════════════
// USUARIOS, RUTAS Y REPORTES
// ════════════════════════════════════════════════════════════

function leerUsuarios() {
  const sh = SH_USU();

  if (!sh) return [];

  const data = sh.getDataRange().getValues();

  return data.slice(1).filter(row => row[0]).map(row => ({
    id_usuario: row[0],
    nombre: row[1],
    id_tienda: row[4],
    nombre_tienda: row[5],
    rol: row[6],
    activo: safeBoolean(row[7]),
    fecha_alta: row[8],
    ultimo_acceso: row[9]
  }));
}

function generarCodigoAcceso() {
  return Utilities.getUuid().replace(/-/g, "").slice(0, 10).toUpperCase();
}

function crearUsuario(b) {
  try {
    const nombre = String(b.nombre || "").trim();
    const rol = String(b.rol || "tienda").toLowerCase();
    const idTienda = rol === "master" ? "" : String(b.id_tienda || "");
    const tienda = idTienda
      ? leerTiendas().find(t => t.id_tienda === idTienda)
      : null;

    if (!nombre || (rol !== "master" && !tienda)) {
      return err("Nombre y sucursal válidos son requeridos");
    }

    const codigo = String(b.codigo_acceso || generarCodigoAcceso()).trim();
    const salt = Utilities.getUuid();
    const idUsuario = "USR-" + Utilities.getUuid().slice(0, 8).toUpperCase();

    SH_USU().appendRow([
      idUsuario,
      nombre,
      hashAccessToken(codigo, salt),
      salt,
      idTienda,
      tienda ? tienda.nombre : "Todas",
      rol,
      true,
      new Date(),
      ""
    ]);

    logEvent("USUARIO_CREADO", {
      id_usuario: idUsuario,
      nombre,
      id_tienda: idTienda,
      rol
    });

    return ok({
      usuario: {
        id_usuario: idUsuario,
        nombre,
        id_tienda: idTienda,
        nombre_tienda: tienda ? tienda.nombre : "Todas",
        rol,
        activo: true
      },
      codigo_acceso: codigo
    });
  } catch (error) {
    return err("Error creando usuario", { detail: error.toString() });
  }
}

function updateUsuario(b) {
  try {
    const sh = SH_USU();
    const data = sh.getDataRange().getValues();

    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]) !== String(b.id_usuario)) continue;

      if (b.nombre !== undefined) sh.getRange(i + 1, 2).setValue(String(b.nombre));

      if (b.id_tienda !== undefined) {
        const tienda = leerTiendas().find(t => t.id_tienda === String(b.id_tienda));
        if (!tienda) return err("Sucursal inválida");
        sh.getRange(i + 1, 5, 1, 2).setValues([[tienda.id_tienda, tienda.nombre]]);
      }

      if (b.activo !== undefined) sh.getRange(i + 1, 8).setValue(safeBoolean(b.activo));

      let codigo = "";

      if (safeBoolean(b.restablecer_acceso)) {
        codigo = generarCodigoAcceso();
        const salt = Utilities.getUuid();
        sh.getRange(i + 1, 3, 1, 2).setValues([[hashAccessToken(codigo, salt), salt]]);
      }

      logEvent("USUARIO_ACTUALIZADO", {
        id_usuario: b.id_usuario,
        id_tienda: b.id_tienda,
        activo: b.activo,
        restablecer_acceso: Boolean(codigo)
      });

      return ok({ id_usuario: b.id_usuario, codigo_acceso: codigo || undefined });
    }

    return err("Usuario no encontrado");
  } catch (error) {
    return err("Error actualizando usuario", { detail: error.toString() });
  }
}

function asignarSucursalSalida(b) {
  const fila = buscarFilaPedido(b.id_pedido);
  const tienda = leerTiendas().find(t => t.id_tienda === String(b.id_tienda_salida || ""));

  if (!fila || !tienda) return err("Pedido o sucursal no encontrados");

  SH_PED().getRange(fila, 38, 1, 2).setValues([[tienda.id_tienda, tienda.nombre]]);
  SH_PED().getRange(fila, 43).setValue("Karla");
  logEvent("SUCURSAL_SALIDA_ASIGNADA", b);

  return ok({
    id_pedido: b.id_pedido,
    id_tienda_salida: tienda.id_tienda,
    nombre_tienda_salida: tienda.nombre
  });
}

function calcularCostoEnvioPorDistancia(distanciaKm) {
  return distanciaKm <= 5.5
    ? 40
    : 40 + Math.ceil((distanciaKm - 5.5) / 0.5) * 5;
}

function cotizarRuta(params) {
  try {
    const idTienda = String(params.id_tienda || "");
    const lat = Number(params.lat);
    const lng = Number(params.lng);
    const tienda = leerTiendas().find(t => t.id_tienda === idTienda);

    if (!tienda || !isFinite(lat) || !isFinite(lng)) {
      return err("Sucursal y destino válidos son requeridos");
    }

    const directions = Maps.newDirectionFinder()
      .setOrigin(tienda.lat + "," + tienda.lng)
      .setDestination(lat + "," + lng)
      .setMode(Maps.DirectionFinder.Mode.DRIVING)
      .getDirections();
    const leg = directions.routes[0].legs[0];
    const distanciaKm = leg.distance.value / 1000;
    const costo = calcularCostoEnvioPorDistancia(distanciaKm);

    return ok({
      id_tienda: tienda.id_tienda,
      distancia_km: Math.round(distanciaKm * 100) / 100,
      costo_envio: costo,
      origen: tienda.nombre,
      metodo: "recorrido_en_calles"
    });
  } catch (error) {
    logEvent("ERROR_COTIZAR_RUTA", params, error.toString());
    return err("No fue posible calcular el recorrido", { detail: error.toString() });
  }
}

function construirReporteMensual(mes) {
  const mesReporte = /^\d{4}-\d{2}$/.test(String(mes || ""))
    ? String(mes)
    : Utilities.formatDate(new Date(), TZ, "yyyy-MM");
  const data = SH_PED().getDataRange().getValues();
  const productos = {};
  const horarios = {};
  const dias = {};
  const sucursales = {};
  let ingresos = 0;
  let pedidos = 0;
  let unidades = 0;

  const acumular = (grupo, clave, cantidad, ingreso) => {
    if (!grupo[clave]) grupo[clave] = { pedidos: 0, unidades: 0, ingresos: 0 };
    grupo[clave].pedidos += 1;
    grupo[clave].unidades += cantidad;
    grupo[clave].ingresos += ingreso;
  };

  for (let i = DATA_ROW - 1; i < data.length; i++) {
    const row = data[i];
    if (!row[0] || !row[1] || String(row[14]) !== "Entregado") continue;

    const fecha = new Date(row[1]);
    if (Utilities.formatDate(fecha, TZ, "yyyy-MM") !== mesReporte) continue;

    const metodo = String(row[12] || "").toLowerCase();
    const estatusPago = String(row[13] || "").toLowerCase();
    const requierePrepago = metodo.indexOf("transfer") >= 0 || metodo.indexOf("linea") >= 0;
    if (requierePrepago && estatusPago !== "pagado") continue;

    let detalle = [];
    try { detalle = JSON.parse(String(row[8] || "[]")); } catch (_) {}

    let unidadesPedido = 0;
    let ingresoPedido = 0;

    detalle.forEach(item => {
      const cantidad = Math.max(0, safeNumber(item.qty));
      const ingreso = cantidad * safeNumber(item.precio);
      const clave = String(item.id || item.nombre || "Sin ID");

      if (!productos[clave]) {
        productos[clave] = {
          id: item.id || "",
          nombre: item.nombre || clave,
          cantidad: 0,
          ingresos: 0,
          pedidos: 0
        };
      }

      productos[clave].cantidad += cantidad;
      productos[clave].ingresos += ingreso;
      productos[clave].pedidos += 1;
      unidadesPedido += cantidad;
      ingresoPedido += ingreso;
    });

    ingresos += ingresoPedido;
    unidades += unidadesPedido;
    pedidos += 1;

    const hora = Utilities.formatDate(fecha, TZ, "HH") + ":00-" +
      Utilities.formatDate(fecha, TZ, "HH") + ":59";
    const dia = Utilities.formatDate(fecha, TZ, "EEEE");
    const sucursal = String(row[25] || row[4] || "Sin sucursal");
    acumular(horarios, hora, unidadesPedido, ingresoPedido);
    acumular(dias, dia, unidadesPedido, ingresoPedido);
    acumular(sucursales, sucursal, unidadesPedido, ingresoPedido);
  }

  const porProducto = Object.keys(productos).map(key => productos[key])
    .sort((a, b) => b.ingresos - a.ingresos);
  const aLista = grupo => Object.keys(grupo).map(clave => ({ clave, ...grupo[clave] }));
  const porHorario = aLista(horarios).sort((a, b) => a.clave.localeCompare(b.clave));
  const porDia = aLista(dias).sort((a, b) => b.ingresos - a.ingresos);
  const porSucursal = aLista(sucursales).sort((a, b) => b.ingresos - a.ingresos);
  const liderCantidad = porProducto.slice().sort((a, b) => b.cantidad - a.cantidad)[0] || null;

  return {
    mes: mesReporte,
    resumen: {
      ingresos_productos: ingresos,
      pedidos_entregados_pagados: pedidos,
      ticket_promedio: pedidos ? ingresos / pedidos : 0,
      unidades_vendidas: unidades,
      producto_lider_cantidad: liderCantidad,
      producto_lider_ingresos: porProducto[0] || null,
      horario_mayores_ventas: porHorario.slice().sort((a, b) => b.ingresos - a.ingresos)[0] || null,
      dia_mayores_ventas: porDia[0] || null
    },
    por_producto: porProducto,
    por_horario: porHorario,
    por_dia_semana: porDia,
    por_sucursal_elegida: porSucursal
  };
}

// ════════════════════════════════════════════════════════════
// MIGRACIÓN CONTROLADA DE ESTRUCTURA — OPERACIÓN V2
// Ejecutar una sola vez desde el editor de Apps Script.
// Primero crea una copia completa del archivo de Sheets en Drive.
// ════════════════════════════════════════════════════════════

function crearRespaldoDriveAntesMigracion() {
  const archivo = DriveApp.getFileById(SS.getId());
  const marca = Utilities.formatDate(new Date(), TZ, "yyyyMMdd-HHmmss");
  const nombre = "Pande_Sheets_RESPALDO_PRE_MIGRACION_" + marca;
  const padres = archivo.getParents();
  const copia = padres.hasNext()
    ? archivo.makeCopy(nombre, padres.next())
    : archivo.makeCopy(nombre);

  return {
    id: copia.getId(),
    nombre: copia.getName(),
    url: copia.getUrl()
  };
}

function verificarAccesosMigracionV2() {
  const hoja = SpreadsheetApp.getActiveSpreadsheet();

  if (!hoja) {
    throw new Error("El proyecto no está vinculado a una hoja de cálculo");
  }

  const archivo = DriveApp.getFileById(hoja.getId());

  return {
    ok: true,
    spreadsheet_id: hoja.getId(),
    nombre_archivo: archivo.getName()
  };
}

function asegurarHojaMigracion(nombre, filaEncabezados, encabezados) {
  let sh = SS.getSheetByName(nombre);

  if (!sh) sh = SS.insertSheet(nombre);

  if (sh.getMaxColumns() < encabezados.length) {
    sh.insertColumnsAfter(
      sh.getMaxColumns(),
      encabezados.length - sh.getMaxColumns()
    );
  }

  sh.getRange(filaEncabezados, 1, 1, encabezados.length)
    .setValues([encabezados])
    .setFontWeight("bold")
    .setBackground("#1f2937")
    .setFontColor("#ffffff");
  sh.setFrozenRows(filaEncabezados);

  return sh;
}

function actualizarTiendaMigracion(idTienda, cambios) {
  const sh = SH_TIE();
  const data = sh.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim().toUpperCase() !== idTienda) continue;

    Object.keys(cambios).forEach(columna => {
      sh.getRange(i + 1, Number(columna)).setValue(cambios[columna]);
    });

    return i + 1;
  }

  return 0;
}

function migrarEstructuraOperacionV2() {
  const lock = LockService.getScriptLock();

  if (!lock.tryLock(30000)) {
    throw new Error("Otra operación está usando la hoja. Intenta nuevamente.");
  }

  try {
    const respaldo = crearRespaldoDriveAntesMigracion();

    const pedidos = [
      "ID_Pedido", "Fecha_Pedido", "ID_Cliente", "Nombre_Cliente",
      "Sucursal", "Tipo_Entrega", "Direccion_Entrega", "Productos_Resumen",
      "Productos_JSON", "Subtotal", "Costo_Envio", "Total", "Metodo_Pago",
      "Estatus_Pago", "Estatus_Pedido", "Comprobante_URL", "Aprobado_Por",
      "Fecha_Aprobacion", "Dia_Semana", "Es_Pedido_Esp", "Notas_Pedido",
      "ID_Kommo_Lead", "Categorias", "Cantidad_Items", "ID_Tienda",
      "Nombre_Tienda", "Fecha_Entrega", "Hora_Entrega", "Es_Programado",
      "Es_Personalizado", "Anticipo_Requerido", "Anticipo_Pagado",
      "Costo_Envio_Estimado", "Ubicacion_URL", "Nombre_Receptor",
      "Distancia_Envio_Km", "Envio_Sujeto_Confirmacion",
      "ID_Tienda_Salida_Interna", "Nombre_Tienda_Salida_Interna",
      "Anulado_Por", "Motivo_Anulacion", "Fecha_Anulacion",
      "Usuario_Ultimo_Cambio"
    ];

    asegurarHojaMigracion("Pedidos", 2, pedidos);
    asegurarHojaMigracion("Inventario", 1, [
      "ID_Tienda", "ID_Producto", "Disponible", "Cantidad",
      "Fecha_Actualizacion", "ID_Usuario", "Nombre_Usuario"
    ]);
    asegurarHojaMigracion("Tiendas", 1, [
      "ID_Tienda", "Nombre", "Direccion", "Lat", "Lng", "WhatsApp",
      "Activa", "Delivery_OK", "Comision_Porcentaje"
    ]);
    asegurarHojaMigracion("Usuarios", 1, [
      "ID_Usuario", "Nombre", "Token_Hash", "Salt", "ID_Tienda",
      "Nombre_Tienda", "Rol", "Activo", "Fecha_Alta", "Ultimo_Acceso"
    ]);
    asegurarHojaMigracion("Aperturas_Diarias", 1, COLUMNAS_APERTURA);
    asegurarHojaMigracion("Revisiones_Inventario", 1, COLUMNAS_REVISION);
    asegurarHojaMigracion("Incidencias_Inventario", 1, COLUMNAS_INCIDENCIA);
    asegurarHojaMigracion("Logs", 1, [
      "Fecha", "Tipo", "Payload", "Respuesta"
    ]);
    asegurarHojaMigracion("Reporte_Mensual", 1, [
      "Mes", "Generado_En", "Ingresos_Productos",
      "Pedidos_Entregados_Pagados", "Ticket_Promedio", "Unidades_Vendidas",
      "Producto_Lider_Cantidad", "Producto_Lider_Ingresos",
      "Horario_Mayores_Ventas", "Dia_Mayores_Ventas"
    ]);
    asegurarHojaAvisosReposicion();

    actualizarTiendaMigracion("LAVIN", {
      6: "529995433776",
      8: true
    });
    actualizarTiendaMigracion("DZITYA", {
      6: "529994393976",
      8: false
    });

    const temozon = actualizarTiendaMigracion("TEMOZON", {
      2: "Temozón",
      3: "Plaza comercial (ubicación aproximada pendiente de alta en Google Maps)",
      4: 21.0612,
      5: -89.6280271,
      7: false,
      8: true
    });

    if (!temozon) {
      SH_TIE().appendRow([
        "TEMOZON",
        "Temozón",
        "Plaza comercial (ubicación aproximada pendiente de alta en Google Maps)",
        21.0612,
        -89.6280271,
        "",
        false,
        true,
        ""
      ]);
    }

    CacheService.getScriptCache().remove("catalogo_publico");
    SpreadsheetApp.flush();
    logEvent("MIGRACION_OPERACION_V2", {
      respaldo_id: respaldo.id,
      hojas: [
        "Pedidos", "Inventario", "Tiendas", "Usuarios",
        "Aperturas_Diarias", "Revisiones_Inventario",
        "Incidencias_Inventario", "Avisos_Reposicion", "Logs",
        "Reporte_Mensual"
      ]
    });

    return {
      ok: true,
      respaldo: respaldo,
      mensaje: "Migración V2 completada"
    };
  } finally {
    lock.releaseLock();
  }
}
