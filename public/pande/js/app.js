const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwGxnv1CbQvLTF9fnQwa3kg6aICwHLWM4n05kGT6x5P7Osjt16-BIe2_AXZ0L-5MmR0/exec";

const FRONTEND_KEY = "PANDE_PUBLIC_2026";
const IMAGE_VERSION = "20260901b";

const PRODUCT_IMAGE_OVERRIDES = {
  T09: "./img/panque-de-naranja-cero-azucar.jpg"
};

let productos = [];
let tiendas = [];
let sucursales = [];
let tiendaSeleccionada = null;
let filtroCategoria = "";
let filtroLinea = "";
let mostrarCatalogoCompleto = false;
const LIMITE_VITRINA = 8;
const PRODUCTOS_PARA_COMPARTIR = new Set(["P01", "P02", "K01", "K02", "K03", "K04"]);

let carrito = [];
// estructura: [{id, cantidad, producto:{...}}]

const cartBtn =
  document.getElementById("cart-btn");

const cartDrawer =
  document.getElementById("cart-drawer");

const closeCart =
  document.getElementById("close-cart");

const overlay =
  document.getElementById("overlay");

const checkoutModal =
  document.getElementById("checkout-modal");

const closeCheckout =
  document.getElementById("close-checkout");

const notifyModal =
  document.getElementById("notify-modal");

const closeNotify =
  document.getElementById("close-notify");

const notifyProductName =
  document.getElementById("notify-product-name");

const notifyStoreName =
  document.getElementById("notify-store-name");

const notifyName =
  document.getElementById("notify-name");

const notifyPhone =
  document.getElementById("notify-phone");

const telefonoPedido = TelefonoPande.enlazar(
  document.getElementById("cliente-pais"),
  document.getElementById("cliente-telefono")
);

const telefonoAviso = TelefonoPande.enlazar(
  document.getElementById("notify-country"),
  notifyPhone
);

const notifyConsent =
  document.getElementById("notify-consent");

const notifyStatus =
  document.getElementById("notify-status");

const notifySubmit =
  document.getElementById("notify-submit");

const storeName =
  document.getElementById("store-name");

const storeNote =
  document.getElementById("store-note");

const storeSelect =
  document.getElementById("store-select");
const storeCards =
  document.getElementById("store-cards");

const btnLocation =
  document.getElementById("btn-location");

const checkoutTienda =
  document.getElementById("checkout-tienda");

const checkoutTiendaHelp =
  document.getElementById("checkout-tienda-help");

const productSearch =
  document.getElementById("product-search");

const specialOrderBtn =
  document.getElementById("btn-special-order");

const metodoPagoSelect =
  document.getElementById("metodo-pago");

const transferenciaInfo =
  document.getElementById("transferencia-info");

const pagoOnlineInfo =
  document.getElementById("pago-online-info");

const receptorNombre =
  document.getElementById("receptor-nombre");

const clienteDireccion =
  document.getElementById("cliente-direccion");

const clienteUbicacion =
  document.getElementById("cliente-ubicacion");

const deliveryQuote =
  document.getElementById("delivery-quote");

const btnDeliveryLocation =
  document.getElementById("btn-delivery-location");

const btnDeliverySearch = document.getElementById("btn-delivery-search");
const deliverySearchStatus = document.getElementById("delivery-search-status");
const deliverySearchResults = document.getElementById("delivery-search-results");
const deliverySearchSource = document.getElementById("delivery-search-source");
const deliveryLinkOptions = document.getElementById("delivery-link-options");
const deliveryLink = document.getElementById("delivery-link");

const deliveryMapWrap =
  document.getElementById("delivery-map-wrap");

const deliveryMapElement =
  document.getElementById("delivery-map");

const deliveryMapStatus =
  document.getElementById("delivery-map-status");

const btnConfirmDeliveryMap =
  document.getElementById("btn-confirm-delivery-map");

const comprobantePedido = document.getElementById("pedido-registrado");
const mensajeComprobante = document.getElementById("pedido-registrado-mensaje");
const estadoCopiaComprobante = document.getElementById("pedido-registrado-copia-estado");
const btnUltimoPedido = document.getElementById("btn-ultimo-pedido");
const estadoRegistroPedido = document.getElementById("estado-registro-pedido");
const estadoRevisionPedido = document.getElementById("estado-revision-pedido");
const progresoRevisionPedido = document.getElementById("progreso-revision-pedido");
const selectorFechaPedido = document.getElementById("tipo-fecha");
const opcionPedidoInmediato = selectorFechaPedido.querySelector('option[value="hoy"]');
const fechaEntregaPedido = document.getElementById("fecha-entrega");
const horaEntregaPedido = document.getElementById("hora-entrega");
const camposHorarioPedido = document.getElementById("fecha-wrapper");
const estadoHorarioPedido = document.getElementById("horario-pedido-estado");
const ayudaHorarioPedido = document.getElementById("fecha-help");
const relojMerida = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Merida", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23"
});
let diferenciaRelojPedido = 0;
const COMPROBANTE_PEDIDO_KEY = "pande_ultimo_pedido";
let ultimoPedido = null;
let registroPedidoEnProceso = false;
let intentoRegistroPedido = null;
let campoRevisionPedido = null;
let datosEditadosDuranteRevision = false;

let busquedaProducto = "";
let productoAvisoSeleccionado = null;

const CARRITO_STORAGE_KEY = "pande_carrito";

const LAVIN_COORDS = {
  lat: 21.0257978,
  lng: -89.6052832
};

let ubicacionGeneradaPorDireccion = false;
let solicitudUbicacion = 0;
let cotizacionRutaActual = null;
let cotizacionRutaClave = "";
let cotizacionRutaPromesa = null;
let cotizacionRutaError = "";
let cotizacionRutaSecuencia = 0;
let cotizacionPedidoConfirmada = null;
let validacionPedidoEnProceso = false;
let deliveryMap = null;
let deliveryMarker = null;
let direccionConfirmada = null;

cartBtn.addEventListener("click",()=>{
  cartDrawer.classList.add("open");
  overlay.classList.add("show");
});

if(specialOrderBtn){
  specialOrderBtn.addEventListener("click",()=>{
    abrirWhatsAppPedidoEspecial();
  });
}

if(metodoPagoSelect){
  metodoPagoSelect.addEventListener("change",()=>{
    actualizarDatosPago();
  });
}

clienteDireccion.addEventListener("input", cambiarDireccionEntrega);
btnDeliverySearch.addEventListener("click", buscarDireccionEntrega);
btnDeliveryLocation.addEventListener("click", usarUbicacionParaEnvio);
btnConfirmDeliveryMap.addEventListener("click", confirmarUbicacionEntrega);
document.getElementById("btn-delivery-map-pick").addEventListener("click", marcarEntregaEnMapa);
document.getElementById("btn-delivery-link").addEventListener("click", ubicarEnlaceEntrega);

closeCart.addEventListener("click",()=>{
  cartDrawer.classList.remove("open");
  overlay.classList.remove("show");
});

overlay.addEventListener("click",()=>{
  cartDrawer.classList.remove("open");
  overlay.classList.remove("show");
});

function guardarCarrito(){
  localStorage.setItem(
    CARRITO_STORAGE_KEY,
    JSON.stringify(carrito)
  );
}

function cargarCarritoGuardado(){

  const guardado =
    localStorage.getItem(CARRITO_STORAGE_KEY);

  if(!guardado) return;

  try{
    const parsed = JSON.parse(guardado);

    if(Array.isArray(parsed)){
      carrito = parsed.filter(item =>
        item &&
        item.id &&
        Number(item.cantidad) > 0 &&
        item.producto
      );
    }
  }catch(_){
    carrito = [];
  }

  actualizarCarrito();
}

function vaciarCarrito(){

  if(carrito.length === 0) return;

  if(!confirm("Vaciar todo el carrito?")) return;

  carrito = [];
  actualizarCarrito();
}

function normalizarWhatsapp(valor){

  const digitos = String(valor || "").replace(/\D/g, "");

  if(digitos.length === 10){
    return `52${digitos}`;
  }

  return digitos;
}

function obtenerWhatsappTienda(tienda){
  return normalizarWhatsapp(tienda?.whatsapp);
}

function abrirWhatsAppPedidoEspecial(){

  const tienda = tiendaSeleccionada || tiendas[0];
  const whatsappTienda = obtenerWhatsappTienda(tienda);

  if(!tienda){
    alert(
      "Todavia no pudimos identificar una sucursal. Espera unos segundos o elige una sucursal e intentalo nuevamente."
    );
    return;
  }

  if(!whatsappTienda){
    alert(
      `El WhatsApp de ${tienda.nombre} aun esta pendiente de activacion. ` +
      "Por favor elige otra sucursal para solicitar tu pedido especial."
    );
    return;
  }

  const mensaje = [
    "Hola Pande, quiero solicitar informacion para hacer un pedido especial.",
    `Mi sucursal seleccionada es ${tienda.nombre}.`
  ].join("\n");

  window.open(
    `https://wa.me/${whatsappTienda}?text=${encodeURIComponent(mensaje)}`,
    "_blank",
    "noopener,noreferrer"
  );
}

function esPagoTarjetaEnLinea(valor){
  return String(valor || "")
    .toLowerCase()
    .includes("en linea");
}

function obtenerOpcionesPago(){

  const entrega =
    document.getElementById("tipo-entrega").value;

  if(entrega === "domicilio"){
    return [
      "Efectivo al recibir",
      "Transferencia",
      "Tarjeta en linea (Santander)"
    ];
  }

  return [
    "Efectivo en tienda",
    "Tarjeta en tienda (terminal)",
    "Transferencia",
    "Tarjeta en linea (Santander)"
  ];
}

function actualizarOpcionesPago(){

  if(!metodoPagoSelect) return;

  const valorActual =
    metodoPagoSelect.value;

  const opciones =
    obtenerOpcionesPago();

  metodoPagoSelect.innerHTML =
    opciones.map(opcion => `
      <option value="${opcion}">
        ${opcion}
      </option>
    `).join("");

  metodoPagoSelect.value =
    opciones.includes(valorActual)
      ? valorActual
      : opciones[0];

  actualizarDatosPago();
}

function actualizarDatosPago(){

  if(!metodoPagoSelect || !transferenciaInfo) return;

  if(metodoPagoSelect.value === "Transferencia"){
    transferenciaInfo.classList.remove("hidden");
  }else{
    transferenciaInfo.classList.add("hidden");
  }

  if(!pagoOnlineInfo) return;

  if(esPagoTarjetaEnLinea(metodoPagoSelect.value)){
    pagoOnlineInfo.classList.remove("hidden");
  }else{
    pagoOnlineInfo.classList.add("hidden");
  }
}

function obtenerSubtotalCarrito(){

  return carrito.reduce(
    (acc, item) =>
      acc + Number(item.producto.precio) * item.cantidad,
    0
  );
}

function obtenerCoordenadasTiendaDelivery(){
  const tienda =
    tiendaSeleccionada || tiendas[0];

  return {
    lat: Number(tienda && tienda.lat) || LAVIN_COORDS.lat,
    lng: Number(tienda && tienda.lng) || LAVIN_COORDS.lng
  };
}

function extraerCoordenadasUbicacion(valor){

  const crudo =
    String(valor || "").trim();

  let texto = crudo;

  try{
    texto = decodeURIComponent(crudo);
  }catch(_){}

  if(!texto) return null;

  const patrones = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|query)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/
  ];

  for(const patron of patrones){
    const match = texto.match(patron);
    if(!match) continue;

    const lat = Number(match[1]);
    const lng = Number(match[2]);

    if(
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lng) <= 180
    ){
      return { lat, lng };
    }
  }

  return null;
}

function marcarUbicacionEntregaPendiente(){
  direccionConfirmada = null;
  invalidarCotizacionRuta();
  const tienePunto = Boolean(clienteUbicacion.value);
  deliveryMapStatus.textContent = tienePunto
    ? "Revisa el marcador. Arrástralo o toca el mapa para señalar la entrada."
    : "Toca el punto de entrega. Con el teclado, mueve el mapa con las flechas y pulsa Intro.";
  btnConfirmDeliveryMap.disabled = !tienePunto;
  btnConfirmDeliveryMap.textContent = "Confirmar punto de entrega";
  btnConfirmDeliveryMap.classList.remove("confirmed");
}

function ocultarMapaEntrega(){
  deliveryMapWrap.classList.add("hidden");
}

function actualizarUbicacionDesdeMapa(coords, generadaPorDireccion = false){
  const lat = Number(coords.lat);
  const lng = Number(coords.lng);
  if(!Number.isFinite(lat) || !Number.isFinite(lng) ||
    Math.abs(lat) > 90 || Math.abs(lng) > 180) return;

  clienteUbicacion.value =
    `https://maps.google.com/?q=${lat.toFixed(6)},${lng.toFixed(6)}`;

  ubicacionGeneradaPorDireccion = generadaPorDireccion;
  marcarUbicacionEntregaPendiente();
  mostrarMapaEntrega({ lat, lng });
  actualizarCotizacionEnvio();
}

function mostrarMapaEntrega(coords = null){
  if(!window.L){
    mostrarEstadoBusqueda("No se pudo cargar el mapa. Recarga la página o elige recoger en tienda.");
    return false;
  }

  const centro = coords || obtenerCoordenadasTiendaDelivery();
  const latLng = [centro.lat, centro.lng];

  deliveryMapWrap.classList.remove("hidden");

  if(!deliveryMap){
    deliveryMap = window.L.map(deliveryMapElement, {
      scrollWheelZoom: false
    });

    window.L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors"
      }
    ).addTo(deliveryMap);

    deliveryMap.on("click", e => {
      cancelarBusquedaEntrega();
      actualizarUbicacionDesdeMapa(e.latlng);
    });
    deliveryMapElement.addEventListener("keydown", e => {
      if(e.key === "Enter" && e.target === deliveryMapElement){
        e.preventDefault();
        cancelarBusquedaEntrega();
        actualizarUbicacionDesdeMapa(deliveryMap.getCenter());
      }
    });
  }

  deliveryMap.invalidateSize({ pan: false });
  deliveryMap.setView(latLng, coords ? Math.max(deliveryMap.getZoom() || 0, 16) : 13);

  if(coords && !deliveryMarker){
    deliveryMarker = window.L.marker(latLng, {
      draggable: true,
      autoPan: true,
      title: "Punto de entrega",
      alt: "Punto de entrega"
    }).addTo(deliveryMap);
    deliveryMarker.on("dragstart", () => {
      cancelarBusquedaEntrega();
      marcarUbicacionEntregaPendiente();
      actualizarCotizacionEnvio();
    });
    deliveryMarker.on("dragend", () => actualizarUbicacionDesdeMapa(deliveryMarker.getLatLng()));
  }else if(coords){
    deliveryMarker.setLatLng(latLng);
  }else if(deliveryMarker){
    deliveryMarker.remove();
    deliveryMarker = null;
  }

  return true;
}

function sincronizarMapaConUbicacion(){
  const coords = extraerCoordenadasUbicacion(clienteUbicacion.value);
  if(!coords){
    ocultarMapaEntrega();
  }else{
    mostrarMapaEntrega(coords);
    deliverySearchSource.hidden = !ubicacionGeneradaPorDireccion;
  }
}

function confirmarUbicacionEntrega(){
  if(!extraerCoordenadasUbicacion(clienteUbicacion.value)) return;
  direccionConfirmada = clienteDireccion.value.trim();
  deliveryMapStatus.textContent = "Punto confirmado. Ya puedes pulsar «Revisar pedido».";
  btnConfirmDeliveryMap.textContent = "Punto confirmado";
  btnConfirmDeliveryMap.classList.add("confirmed");
  btnConfirmDeliveryMap.disabled = true;
  actualizarCotizacionEnvio();
}

function mostrarEstadoBusqueda(mensaje = ""){
  deliverySearchStatus.hidden = !mensaje;
  deliverySearchStatus.textContent = mensaje;
}

function enfocarMapaEntrega(){
  if(deliveryMapWrap.classList.contains("hidden")) return;
  deliveryMapWrap.scrollIntoView({ block: "nearest" });
  deliveryMapElement.focus({ preventScroll: true });
}

function cancelarBusquedaEntrega(){
  solicitudUbicacion += 1;
  btnDeliverySearch.disabled = false;
  btnDeliverySearch.textContent = "Buscar en el mapa";
  btnDeliveryLocation.disabled = false;
  btnDeliveryLocation.textContent = "Usar mi ubicación";
  deliverySearchResults.hidden = true;
  deliverySearchResults.replaceChildren();
  deliverySearchSource.hidden = true;
  mostrarEstadoBusqueda();
}

function cambiarDireccionEntrega(){
  clienteDireccion.classList.remove("error");
  cancelarBusquedaEntrega();
  if(ubicacionGeneradaPorDireccion){
    clienteUbicacion.value = "";
    ubicacionGeneradaPorDireccion = false;
    ocultarMapaEntrega();
  }
  marcarUbicacionEntregaPendiente();
  actualizarCotizacionEnvio();
}

async function buscarDireccionEntrega(){
  const direccion = clienteDireccion.value.trim();
  if(direccion.length < 4){
    mostrarEstadoBusqueda("Escribe la calle y agrega el número o la colonia.");
    clienteDireccion.focus();
    return;
  }
  cancelarBusquedaEntrega();
  clienteUbicacion.value = "";
  ubicacionGeneradaPorDireccion = false;
  marcarUbicacionEntregaPendiente();
  ocultarMapaEntrega();
  actualizarCotizacionEnvio();
  const solicitud = solicitudUbicacion;
  btnDeliverySearch.disabled = true;
  btnDeliverySearch.textContent = "Buscando…";
  mostrarEstadoBusqueda("Buscando la dirección…");
  try{
    const lugares = await DomiciliosPande.buscar(direccion);
    if(solicitud !== solicitudUbicacion || direccion !== clienteDireccion.value.trim()) return;
    if(!lugares.length){
      mostrarEstadoBusqueda("No encontramos esa dirección. Agrega la colonia o marca el punto en el mapa.");
      return;
    }

    deliverySearchSource.hidden = false;
    if(lugares.length === 1){
      elegirDireccionEntrega(lugares[0]);
      return;
    }
    mostrarEstadoBusqueda("Elige la coincidencia más cercana a tu dirección.");
    deliverySearchResults.hidden = false;
    for(const lugar of lugares){
      const opcion = document.createElement("button");
      opcion.type = "button";
      opcion.textContent = lugar.etiqueta;
      opcion.addEventListener("click", () => elegirDireccionEntrega(lugar));
      deliverySearchResults.append(opcion);
    }
  }catch(_){
    if(solicitud === solicitudUbicacion){
      mostrarEstadoBusqueda("La búsqueda no está disponible. Usa tu ubicación o marca el punto en el mapa.");
    }
  }finally{
    if(solicitud === solicitudUbicacion){
      btnDeliverySearch.disabled = false;
      btnDeliverySearch.textContent = "Buscar en el mapa";
    }
  }
}

function elegirDireccionEntrega(lugar){
  deliverySearchResults.hidden = true;
  mostrarEstadoBusqueda(lugar.etiqueta);
  actualizarUbicacionDesdeMapa(lugar, true);
  if(lugar.aproximada && window.L){
    deliveryMapStatus.textContent = "El punto es aproximado. Mueve el marcador hasta la entrada y confirma.";
  }
  enfocarMapaEntrega();
}

function marcarEntregaEnMapa(){
  cancelarBusquedaEntrega();
  marcarUbicacionEntregaPendiente();
  if(mostrarMapaEntrega(extraerCoordenadasUbicacion(clienteUbicacion.value))){
    enfocarMapaEntrega();
  }
  actualizarCotizacionEnvio();
}

function ubicarEnlaceEntrega(){
  const coords = extraerCoordenadasUbicacion(deliveryLink.value);
  if(!coords){
    mostrarEstadoBusqueda("Ese enlace no incluye un punto. Busca la dirección o márcala en el mapa.");
    return;
  }
  cancelarBusquedaEntrega();
  deliveryLinkOptions.open = false;
  actualizarUbicacionDesdeMapa(coords);
  enfocarMapaEntrega();
}

function usarUbicacionParaEnvio(){
  cancelarBusquedaEntrega();
  if(!navigator.geolocation){
    mostrarEstadoBusqueda("Tu navegador no permite compartir ubicación. Busca la dirección o márcala en el mapa.");
    return;
  }

  const solicitud = solicitudUbicacion;
  marcarUbicacionEntregaPendiente();
  actualizarCotizacionEnvio();
  btnDeliveryLocation.disabled = true;
  btnDeliveryLocation.textContent = "Buscando ubicación…";

  navigator.geolocation.getCurrentPosition(
    pos => {
      if(solicitud !== solicitudUbicacion) return;
      cancelarBusquedaEntrega();
      actualizarUbicacionDesdeMapa(
        { lat: pos.coords.latitude, lng: pos.coords.longitude }
      );
      enfocarMapaEntrega();
    },
    () => {
      if(solicitud !== solicitudUbicacion) return;
      cancelarBusquedaEntrega();
      mostrarEstadoBusqueda("No pudimos obtener tu ubicación. Busca la dirección o marca el punto en el mapa.");
    },
    {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 60000
    }
  );
}

function ubicacionEntregaConfirmada(){
  return direccionConfirmada !== null && direccionConfirmada === clienteDireccion.value.trim();
}

function obtenerTiendaCotizacion(){
  return tiendaSeleccionada || tiendas[0] || null;
}

function ajustarModoEntregaSucursal(){
  const entrega = document.getElementById("tipo-entrega");
  const domicilio = entrega.querySelector('option[value="domicilio"]');
  const ofreceEnvio = obtenerTiendaCotizacion()?.delivery_ok === true;
  const volverARecoger = !ofreceEnvio && entrega.value === "domicilio";
  domicilio.disabled = !ofreceEnvio;
  domicilio.hidden = !ofreceEnvio;
  if(volverARecoger){
    entrega.value = "pickup";
    entrega.dispatchEvent(new Event("change"));
  }
}

function crearClaveRuta(coordsCliente, tienda = obtenerTiendaCotizacion()){
  return [
    tienda ? tienda.id_tienda : "",
    Number(coordsCliente.lat).toFixed(6),
    Number(coordsCliente.lng).toFixed(6)
  ].join("|");
}

function ocultarResumenPedidoPorCambio(){
  cotizacionPedidoConfirmada = null;
  limpiarEstadoRevisionPedido();

  const resumen = document.getElementById("resumen-pedido");
  const btnWhatsapp = document.getElementById("btn-whatsapp");
  const btnConfirmar = document.getElementById("btn-confirmar");

  if(resumen) resumen.classList.add("hidden");
  if(btnWhatsapp){
    btnWhatsapp.classList.add("hidden");
    if(!registroPedidoEnProceso) btnWhatsapp.textContent = "Registrar pedido";
  }
  if(btnConfirmar) btnConfirmar.classList.remove("hidden");
  estadoRegistroPedido.hidden = true;
}

function invalidarCotizacionRuta(){
  cotizacionRutaSecuencia += 1;
  cotizacionRutaActual = null;
  cotizacionRutaClave = "";
  cotizacionRutaPromesa = null;
  cotizacionRutaError = "";
  ocultarResumenPedidoPorCambio();
  actualizarEstadoBotonesCotizacion();
}

function actualizarEstadoBotonesCotizacion(){
  const btnConfirmar = document.getElementById("btn-confirmar");
  const btnWhatsapp = document.getElementById("btn-whatsapp");
  const entrega = document.getElementById("tipo-entrega");
  const cotizando = entrega.value === "domicilio" && Boolean(cotizacionRutaPromesa);

  if(btnConfirmar){
    btnConfirmar.disabled = validacionPedidoEnProceso || registroPedidoEnProceso;
    btnConfirmar.textContent = validacionPedidoEnProceso ? "Revisando pedido…" : "Revisar pedido";
  }

  const esperandoEnvio = validacionPedidoEnProceso && cotizando;
  progresoRevisionPedido.hidden = !esperandoEnvio;
  if(esperandoEnvio){
    const origen = obtenerTiendaCotizacion()?.nombre || "la sucursal elegida";
    progresoRevisionPedido.textContent = `Calculando el envío desde ${origen}. El resumen aparecerá aquí.`;
  }

  if(btnWhatsapp){
    btnWhatsapp.disabled = cotizando || validacionPedidoEnProceso ||
      registroPedidoEnProceso || !cotizacionPedidoConfirmada;
  }
}

async function solicitarCotizacionRuta(coordsCliente){
  const tienda = obtenerTiendaCotizacion();

  if(!tienda) return null;

  const clave = crearClaveRuta(coordsCliente, tienda);

  if(cotizacionRutaActual && cotizacionRutaActual.clave === clave){
    return cotizacionRutaActual;
  }

  if(cotizacionRutaPromesa && cotizacionRutaClave === clave){
    return cotizacionRutaPromesa;
  }

  cotizacionRutaClave = clave;
  cotizacionRutaActual = null;
  cotizacionRutaError = "";
  cotizacionPedidoConfirmada = null;

  const solicitudId = ++cotizacionRutaSecuencia;
  const idTienda = String(tienda.id_tienda || "");
  const nombreTienda = String(tienda.nombre || "");
  const destino = {
    lat: Number(coordsCliente.lat),
    lng: Number(coordsCliente.lng)
  };

  const url = new URL(SCRIPT_URL);
  url.searchParams.set("action", "cotizarRuta");
  url.searchParams.set("key", FRONTEND_KEY);
  url.searchParams.set("id_tienda", idTienda);
  url.searchParams.set("lat", destino.lat);
  url.searchParams.set("lng", destino.lng);

  const controlador = new AbortController();
  const limiteDeEspera = setTimeout(() => controlador.abort(), 20000);
  const promesa = fetch(url.toString(), { cache: "no-store", signal: controlador.signal })
    .then(res => {
      if(!res.ok) throw new Error("No se pudo cotizar el recorrido");
      return res.json();
    })
    .then(data => {
      if(!data.ok) throw new Error(data.error || "No se pudo cotizar");

      if(
        solicitudId !== cotizacionRutaSecuencia ||
        cotizacionRutaClave !== clave
      ){
        return null;
      }

      if(String(data.id_tienda || "") !== idTienda){
        throw new Error("La cotizacion corresponde a otra sucursal");
      }

      const resultado = {
        clave,
        idTienda,
        nombreTienda,
        tiendaLat: Number(tienda.lat),
        tiendaLng: Number(tienda.lng),
        destinoLat: destino.lat,
        destinoLng: destino.lng,
        costo: Number(data.costo_envio),
        distanciaKm: Number(data.distancia_km),
        sujetoConfirmacion: false,
        metodo: data.metodo || "recorrido_en_calles",
        generadoEn: new Date().toISOString()
      };

      if(
        !Number.isFinite(resultado.costo) ||
        !Number.isFinite(resultado.distanciaKm)
      ){
        throw new Error("La cotizacion recibida no es valida");
      }

      cotizacionRutaActual = resultado;
      return resultado;
    })
    .catch(error => {
      if(
        solicitudId !== cotizacionRutaSecuencia ||
        cotizacionRutaClave !== clave
      ){
        return null;
      }

      cotizacionRutaError = error.message || "No se pudo cotizar el recorrido";
      cotizacionRutaActual = null;
      return null;
    })
    .finally(() => {
      clearTimeout(limiteDeEspera);
      if(
        solicitudId === cotizacionRutaSecuencia &&
        cotizacionRutaPromesa === promesa
      ){
        cotizacionRutaPromesa = null;
        actualizarCotizacionEnvio();
      }

      actualizarEstadoBotonesCotizacion();
    });

  cotizacionRutaPromesa = promesa;

  actualizarCotizacionEnvio();
  actualizarEstadoBotonesCotizacion();
  return promesa;
}

async function asegurarCotizacionRuta(){
  if(document.getElementById("tipo-entrega").value !== "domicilio") return true;

  const coordsCliente = extraerCoordenadasUbicacion(
    clienteUbicacion ? clienteUbicacion.value : ""
  );

  if(!coordsCliente || !ubicacionEntregaConfirmada()) return null;

  const claveEsperada = crearClaveRuta(coordsCliente);
  const resultado = await solicitarCotizacionRuta(coordsCliente);

  if(!resultado || resultado.clave !== claveEsperada){
    return null;
  }

  return resultado;
}

function obtenerCotizacionEnvio(coordsCliente){
  const clave = crearClaveRuta(coordsCliente);

  if(cotizacionRutaActual && cotizacionRutaActual.clave === clave){
    return cotizacionRutaActual;
  }

  if(cotizacionRutaError && cotizacionRutaClave === clave){
    return {
      costo: 0,
      distanciaKm: null,
      sujetoConfirmacion: true,
      cotizandoRuta: false,
      errorRuta: cotizacionRutaError
    };
  }

  if(!cotizacionRutaPromesa || cotizacionRutaClave !== clave){
    solicitarCotizacionRuta(coordsCliente);
  }

  return {
    costo: 0,
    distanciaKm: null,
    sujetoConfirmacion: true,
    cotizandoRuta: Boolean(cotizacionRutaPromesa),
    errorRuta: cotizacionRutaError
  };
}

function actualizarCotizacionEnvio(){

  actualizarEstadoBotonesCotizacion();

  const entrega =
    document.getElementById("tipo-entrega").value;
  const coords = extraerCoordenadasUbicacion(clienteUbicacion.value);
  if(entrega !== "domicilio" || !coords || !ubicacionEntregaConfirmada()){
    deliveryQuote.classList.add("hidden");
    return;
  }

  const subtotal =
    obtenerSubtotalCarrito();

  const cotizacion =
    obtenerCotizacionEnvio(coords);

  deliveryQuote.classList.remove("hidden");
  deliveryQuote.classList.toggle(
    "warning",
    cotizacion.sujetoConfirmacion
  );

  if(cotizacion.cotizandoRuta){
    deliveryQuote.classList.remove("warning");
    deliveryQuote.innerHTML = `
      <strong>Calculando recorrido...</strong>
      <span>Desde ${escapeHtml(tiendaSeleccionada?.nombre || "la sucursal")} hasta el punto confirmado.</span>
      <span>Productos: $${subtotal}</span>
    `;
    return;
  }

  if(cotizacion.errorRuta){
    deliveryQuote.innerHTML = `
      <strong>No pudimos calcular el recorrido</strong>
      <span>Revisa el punto de entrega o pulsa «Revisar pedido» para reintentar.</span>
    `;
    return;
  }

  deliveryQuote.innerHTML = `
    <strong>Cotización de envío</strong>
    <span>Productos: $${subtotal}</span>
    <span>Envío: $${cotizacion.costo} · ${cotizacion.distanciaKm} km por calles</span>
    <span>Total estimado: $${subtotal + cotizacion.costo}</span>
  `;
}

function getUrlParam(name){
  const params =
    new URLSearchParams(window.location.search);

  return params.get(name) || "";
}

function escapeHtml(value){
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function insertarTarjetaCliente(){
  let card =
    document.getElementById("pande-cliente-card");

  if(card) return card;

  card = document.createElement("div");
  card.id = "pande-cliente-card";
  card.className = "cliente-card";

  const hero =
    document.getElementById("inicio");

  const main =
    document.querySelector("main");

  if(hero && hero.parentNode){
    hero.insertAdjacentElement("afterend", card);
  }else if(main){
    main.insertAdjacentElement("afterbegin", card);
  }else{
    document.body.insertAdjacentElement("afterbegin", card);
  }

  return card;
}

function mostrarSaludoCliente(cliente){
  if(!cliente || !cliente.nombre) return;

  const card =
    insertarTarjetaCliente();

  card.innerHTML = `
    <strong>Hola, ${escapeHtml(cliente.nombre)}.</strong>
    Tu cat&aacute;logo personalizado est&aacute; listo para que elijas tus productos.
  `;
}

function mostrarAvisoAccesoCliente(){
  const card =
    insertarTarjetaCliente();

  card.innerHTML = `
    <strong>Tu enlace no est&aacute; activo.</strong>
    Escr&iacute;benos por WhatsApp para recibir un nuevo enlace de cat&aacute;logo.
  `;
}

function guardarClientePersonalizado(data){
  const cliente = {
    sid: data.sid || "",
    lead_id: data.lead_id || data.id_kommo || "",
    contact_id: data.contact_id || "",
    nombre: data.nombre || "",
    nombre_completo: data.nombre_completo || "",
    telefono: data.telefono || data.celular || data.whatsapp || "",
    estatus: data.estatus || "",
    fecha_vencimiento: data.fecha_vencimiento || ""
  };

  sessionStorage.setItem(
    "pande_cliente",
    JSON.stringify(cliente)
  );

  sessionStorage.setItem("pande_sid", cliente.sid);
  sessionStorage.setItem("pande_lead_id", cliente.lead_id);
  sessionStorage.setItem("pande_contact_id", cliente.contact_id);
  sessionStorage.setItem("pande_cliente_nombre", cliente.nombre);
  sessionStorage.setItem(
    "pande_cliente_nombre_completo",
    cliente.nombre_completo
  );

  if(cliente.telefono){
    sessionStorage.setItem(
      "pande_cliente_telefono",
      cliente.telefono
    );
  }

  return cliente;
}

function obtenerClientePersonalizado(){
  try{
    return JSON.parse(
      sessionStorage.getItem("pande_cliente") || "{}"
    );
  }catch(_){
    return {};
  }
}

function aplicarClienteEnCheckout(cliente){
  if(!cliente) return;

  const nombreInput =
    document.getElementById("cliente-nombre");

  if(nombreInput && (cliente.nombre_completo || cliente.nombre)){
    nombreInput.value =
      cliente.nombre_completo || cliente.nombre;
  }

  if(cliente.telefono) telefonoPedido.cargar(cliente.telefono);
}

function manejarRespuestaClienteSid(data){
  if(!data || !data.ok){
    console.warn("Pande: acceso no valido o vencido.", data);
    mostrarAvisoAccesoCliente();
    return;
  }

  const cliente =
    guardarClientePersonalizado(data);

  mostrarSaludoCliente(cliente);
  aplicarClienteEnCheckout(cliente);
}

function leerRespuestaClienteSid(texto, callbackName){
  const limpio =
    String(texto || "").trim();

  if(!limpio || limpio.startsWith("<")){
    throw new Error("Respuesta de sid no valida");
  }

  if(limpio.startsWith(`${callbackName}(`)){
    const inicio =
      limpio.indexOf("(") + 1;

    const fin =
      limpio.lastIndexOf(")");

    return JSON.parse(limpio.slice(inicio, fin));
  }

  return JSON.parse(limpio);
}

async function cargarClientePorSid(sid){
  if(!sid){
    console.warn("Pande: no se recibio sid en la URL.");
    return;
  }

  const callbackName =
    `pandeClienteCallback_${Date.now()}_${Math.floor(Math.random() * 10000)}`;

  try{
    const res =
      await fetch(
        `${SCRIPT_URL}?pande_sid=${encodeURIComponent(sid)}&callback=${encodeURIComponent(callbackName)}`
      );

    const texto =
      await res.text();

    const data =
      leerRespuestaClienteSid(texto, callbackName);

    manejarRespuestaClienteSid(data);
  }catch(error){
    console.error("Pande: no se pudo consultar el cliente.");
    console.error(error);
    mostrarAvisoAccesoCliente();
  }
}

function inicializarAccesoPersonalizado(){
  const sid =
    getUrlParam("sid");

  if(sid){
    cargarClientePorSid(sid);
  }
}

function precargarClienteDesdeUrl(){

  const nombre =
    getUrlParam("nombre") ||
    getUrlParam("name") ||
    getUrlParam("cliente");

  const telefono =
    getUrlParam("telefono") ||
    getUrlParam("phone") ||
    getUrlParam("whatsapp") ||
    getUrlParam("tel");

  if(nombre){
    document.getElementById("cliente-nombre").value =
      nombre.trim();
  }

  if(telefono) telefonoPedido.cargar(telefono);
}

async function cargarCatalogo(){

  try{

    const sucursalesCache = localStorage.getItem("pande_sucursales_cache");
    if(sucursalesCache){
      try{
        actualizarSucursales(JSON.parse(sucursalesCache));
      }catch(_){}
    }
    
    const tiendasData = await fetchJsonConReintento(
      `${SCRIPT_URL}?action=getTiendas&key=${FRONTEND_KEY}`
    );

    actualizarSucursales(tiendasData);
    localStorage.setItem("pande_sucursales_cache", JSON.stringify({ tiendas, sucursales }));

    const tiendaGuardada =
      localStorage.getItem("pande_tienda");

    if(
      tiendaGuardada &&
      tiendas.some(t => t.id_tienda === tiendaGuardada)
    ){
      await seleccionarTienda(tiendaGuardada, false);
      return;
    }

    localStorage.removeItem("pande_tienda");

    if(tiendas.length){
      tiendaSeleccionada =
        tiendas.find(t => t.id_tienda === "LAVIN") ||
        tiendas[0];

      actualizarVistaTienda(
        "Sucursal predeterminada. Puedes cambiarla."
      );

      await cargarCatalogoPorTienda(
        tiendaSeleccionada.id_tienda
      );
    }

    detectarTiendaCercana();

  }catch(err){
    console.error(err);

    if(storeCards && !sucursales.length){
      storeCards.textContent = "No pudimos cargar las sucursales. Recarga la página para intentar de nuevo.";
    }
    if(storeNote){
      storeNote.textContent = productos.length
        ? "Mostrando la ultima informacion guardada. Intentaremos actualizarla nuevamente."
        : "No pudimos cargar el catalogo. Revisa tu conexion y recarga la pagina.";
    }
  }
}

function esperar(ms){
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchJsonConReintento(url, intentos = 3){
  let ultimoError = null;

  for(let intento = 1; intento <= intentos; intento++){
    try{
      const respuesta = await fetch(url, { cache: "no-store" });

      if(!respuesta.ok){
        throw new Error(`Respuesta HTTP ${respuesta.status}`);
      }

      const data = await respuesta.json();

      if(data.ok === false){
        throw new Error(data.error || "Respuesta invalida del servidor");
      }

      return data;
    }catch(error){
      ultimoError = error;

      if(intento < intentos){
        await esperar(700 * intento);
      }
    }
  }

  throw ultimoError || new Error("No se pudo consultar el servidor");
}

function actualizarSucursales(datos){
  tiendas = datos.tiendas || [];
  sucursales = [...(datos.sucursales || tiendas)].sort((a, b) =>
    (a.ficha_web?.orden ?? Number.MAX_SAFE_INTEGER) - (b.ficha_web?.orden ?? Number.MAX_SAFE_INTEGER));
  pintarSucursales();
  pintarSelectTiendas();
}

function telefonoSucursal(tienda){
  return normalizarWhatsapp(tienda.ficha_web?.telefono || tienda.whatsapp);
}

function pintarSucursales(){
  if(!storeCards) return;
  if(!sucursales.length){
    storeCards.textContent = "No hay sucursales publicadas.";
    return;
  }

  storeCards.innerHTML = sucursales.map(tienda => {
    const ficha = tienda.ficha_web || {};
    const id = escapeHtml(tienda.id_tienda);
    const tituloId = `sucursal-titulo-${id}`;
    const nombre = escapeHtml(tienda.nombre);
    const telefono = telefonoSucursal(tienda);
    const telefonoVisible = `+${telefono.replace(/^52(\d{3})(\d{3})(\d{4})$/, "52 $1 $2 $3")}`;
    const tel = telefono ? `tel:+${telefono}` : "";
    const direccion = escapeHtml(tienda.direccion);
    const ubicacion = tienda.lat || tienda.lng
      ? `${tienda.lat},${tienda.lng}`
      : tienda.direccion;
    const modoPedido = tienda.activa && tienda.delivery_ok
      ? "Recoger en tienda y envío a domicilio"
      : !tienda.activa && tel
        ? "Recoger en tienda · Pedidos por teléfono"
        : "Recoger en tienda";
    const horario = [
      ficha.lunes_sabado ? `Lun a sáb ${escapeHtml(ficha.lunes_sabado)}` : "",
      ficha.domingo ? `Dom ${escapeHtml(ficha.domingo)}` : ""
    ].filter(Boolean).join("<br>");
    const foto = /^(?:\/pande\/[\w./-]+|https:\/\/[^\s\\]+)$/i.test(ficha.foto || "")
      ? `<img class="store-photo" src="${escapeHtml(ficha.foto)}" alt="" loading="lazy" decoding="async">`
      : "";
    const pedido = tienda.activa || tel
      ? `<a class="button outline" href="${tel || "#catalogo"}" data-choose-store="${id}">Pedir desde esta sucursal</a>`
      : "";
    const mapa = ubicacion
      ? `<a class="text-link" href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(ubicacion)}" target="_blank" rel="noopener">Cómo llegar</a>`
      : "";

    return `
      <article class="store-card" id="ficha-sucursal-${id}" aria-labelledby="${tituloId}">
        <header class="store-cover" data-branch="${id}">
          ${foto}
          <h3 id="${tituloId}">${nombre}</h3>
        </header>
        <div class="store-detail">
          <p>${modoPedido}</p>
          ${horario ? `<p class="store-hours">${horario}</p>` : ""}
          <address class="store-contact">
            ${direccion ? `<span class="store-address">${direccion}</span>` : ""}
            ${tel ? `Tel. <a href="${tel}">${telefonoVisible}</a>` : ""}
          </address>
          <div class="store-actions">${pedido} ${mapa}</div>
        </div>
      </article>`;
  }).join("");
}

function pintarSelectTiendas(){
  if(!storeSelect || !checkoutTienda) return;

  storeSelect.replaceChildren();
  checkoutTienda.replaceChildren();
  tiendas.forEach(tienda => {
    storeSelect.add(new Option(tienda.nombre, tienda.id_tienda));
    checkoutTienda.add(new Option(tienda.nombre, tienda.id_tienda));
  });

  const sucursalesTelefonicas = sucursales.filter(tienda => !tienda.activa && telefonoSucursal(tienda));
  if(sucursalesTelefonicas.length){
    const porTelefono = document.createElement("optgroup");
    porTelefono.label = "Pedidos por teléfono";
    sucursalesTelefonicas.forEach(tienda => {
      const option = new Option(tienda.nombre, `contacto:${tienda.id_tienda}`);
      option.dataset.sucursal = tienda.id_tienda;
      porTelefono.append(option);
    });
    storeSelect.append(porTelefono);
  }
}

async function seleccionarTienda(idTienda, guardar = true){

  const tienda =
    tiendas.find(t => t.id_tienda === idTienda);

  if(!tienda) return;

  if(
    !tiendaSeleccionada ||
    tiendaSeleccionada.id_tienda !== tienda.id_tienda
  ){
    invalidarCotizacionRuta();
  }

  tiendaSeleccionada = tienda;

  if(guardar){
    localStorage.setItem(
      "pande_tienda",
      tienda.id_tienda
    );
  }

  actualizarVistaTienda(
    "Puedes cambiarla si prefieres otra sucursal."
  );

  actualizarCotizacionEnvio();

  await cargarCatalogoPorTienda(tienda.id_tienda);
}

function actualizarVistaTienda(nota){

  if(!tiendaSeleccionada) return;

  if(storeName){
    storeName.textContent =
      tiendaSeleccionada.nombre;
  }

  if(storeNote){
    storeNote.textContent = nota;
  }

  if(storeSelect){
    storeSelect.value =
      tiendaSeleccionada.id_tienda;
  }

  if(checkoutTienda){
    checkoutTienda.value =
      tiendaSeleccionada.id_tienda;
  }

  ajustarModoEntregaSucursal();
  if(checkoutModal.classList.contains("show")) actualizarHorarioPedido();

  if(specialOrderBtn){
    specialOrderBtn.setAttribute(
      "aria-label",
      `Solicitar pedido especial por WhatsApp a ${tiendaSeleccionada.nombre}`
    );
  }
}

function sincronizarCarritoConCatalogo(){
  if(!carrito.length) return;

  let removidos = 0;
  carrito = carrito.reduce((resultado, item) => {
    const productoActual = productos.find(p => p.id === item.id);

    if(!productoActual || productoActual.disponible_en_tienda === false){
      removidos++;
      return resultado;
    }

    resultado.push({
      id: item.id,
      cantidad: item.cantidad,
      producto: productoActual
    });
    return resultado;
  }, []);

  if(removidos){
    actualizarCarrito();
    if(storeNote){
      storeNote.textContent =
        "Actualizamos tu carrito porque algunos productos están agotados en esta sucursal.";
    }
  }
}

async function cargarCatalogoPorTienda(idTienda){

  const cacheKey =
    `pande_catalogo_${idTienda}_${IMAGE_VERSION}`;

  const cache =
    localStorage.getItem(cacheKey);

  let cacheCargado = false;

  if(cache){
    try{
      productos = JSON.parse(cache);
      cacheCargado = Array.isArray(productos) && productos.length > 0;
      sincronizarCarritoConCatalogo();
      render();
    }catch(_){}
  }

  try{
    const data = await fetchJsonConReintento(
      `${SCRIPT_URL}?action=getCatalogoPorTienda&key=${FRONTEND_KEY}&id_tienda=${idTienda}`
    );

    if(tiendaSeleccionada?.id_tienda !== idTienda) return;
    productos = data.productos || [];

    sincronizarCarritoConCatalogo();

    localStorage.setItem(
      cacheKey,
      JSON.stringify(productos)
    );

    render();
  }catch(error){
    if(!cacheCargado){
      throw error;
    }

    console.warn("Catalogo sin actualizar; se usa cache local", error);
  }
}

function detectarTiendaCercana(){

  if(!navigator.geolocation || !tiendas.length){
    return;
  }

  navigator.geolocation.getCurrentPosition(
    pos => {

      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;

      let mejor = null;
      let mejorDistancia = Infinity;

      tiendas.forEach(tienda=>{

        const distancia = calcularDistanciaKm(
          lat,
          lng,
          Number(tienda.lat),
          Number(tienda.lng)
        );

        if(distancia < mejorDistancia){
          mejor = tienda;
          mejorDistancia = distancia;
        }
      });

      if(mejor){
        if(
          !tiendaSeleccionada ||
          tiendaSeleccionada.id_tienda !== mejor.id_tienda
        ){
          invalidarCotizacionRuta();
        }

        tiendaSeleccionada = mejor;

        localStorage.setItem(
          "pande_tienda",
          mejor.id_tienda
        );

        actualizarVistaTienda(
          "Es la sucursal mas cercana segun tu ubicacion."
        );

        actualizarCotizacionEnvio();

        cargarCatalogoPorTienda(mejor.id_tienda);
      }

    },
    () => {
      if(storeNote){
        storeNote.textContent =
          "No pudimos detectar tu ubicacion. Puedes elegir sucursal manualmente.";
      }
    },
    {
      enableHighAccuracy: false,
      timeout: 6000,
      maximumAge: 600000
    }
  );
}

function calcularDistanciaKm(lat1, lon1, lat2, lon2){

  const R = 6371;
  const dLat = gradosARadianes(lat2 - lat1);
  const dLon = gradosARadianes(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(gradosARadianes(lat1)) *
    Math.cos(gradosARadianes(lat2)) *
    Math.sin(dLon / 2) *
    Math.sin(dLon / 2);

  const c =
    2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

function gradosARadianes(grados){
  return grados * (Math.PI / 180);
}

function normalizarTexto(valor){
  return String(valor || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function normalizarCategoria(categoria){

  const original =
    String(categoria || "").trim();

  const limpia =
    normalizarTexto(original);

  if(!limpia) return "Individual";

  if(
    limpia === "individual" ||
    limpia === "muffin" ||
    limpia === "pan"
  ){
    return "Individual";
  }

  if(
    limpia === "para compartir" ||
    limpia === "paracompartir" ||
    limpia === "pedesp"
  ){
    return "Para compartir";
  }

  if(
    limpia === "frios" ||
    limpia === "fr?os" ||
    (
      limpia.startsWith("fr") &&
      limpia.endsWith("os") &&
      limpia.length <= 7
    ) ||
    limpia === "rebanada"
  ){
    return "Frios";
  }

  if(
    limpia === "de temporada" ||
    limpia === "temporada"
  ){
    return "De temporada";
  }

  return original;
}

function crearCategoriaId(categoria){

  const idsCategorias = {
    Individual: "Individual",
    "Para compartir": "Para-compartir",
    Frios: "Frios",
    "De temporada": "De-temporada"
  };

  if(idsCategorias[categoria]){
    return idsCategorias[categoria];
  }

  return normalizarTexto(categoria)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function versionarImagenLocal(url){

  if(!url) return url;

  const esImagenLocal =
    url.includes("/pande/img/") ||
    url.startsWith("./img/") ||
    url.startsWith("img/");

  if(!esImagenLocal) return url;

  const separador =
    url.includes("?") ? "&" : "?";

  return `${url}${separador}v=${IMAGE_VERSION}`;
}

function obtenerImagenProducto(producto){

  const url =
    PRODUCT_IMAGE_OVERRIDES[producto.id] ||
    producto.img_url ||
    "https://images.unsplash.com/photo-1551024601-bec78aea704b?q=80&w=800&auto=format&fit=crop";

  return versionarImagenLocal(url);
}

function coincideLinea(producto, linea){
  const normalizada = normalizarTexto(producto.linea).replace(/\s/g, "");
  if(linea === "bebidas-snacks") return ["bebida", "snack"].includes(normalizada);
  return !linea || normalizada === linea;
}

function nombreLinea(producto){
  return coincideLinea(producto, "sinazucar") ? "Sin azúcar" : (producto.linea || "");
}

function accionesDeProducto(producto, cantidad){
  const nombre = escapeHtml(producto.nombre);
  if(!cantidad){
    return '<button type="button" class="button primary" data-cart-change="1">Agregar</button>';
  }
  return `<div class="qty-controls" role="group" aria-label="Cantidad de ${nombre}">
    <button class="qty-btn" type="button" data-cart-change="-1" aria-label="Quitar una unidad de ${nombre}">−</button>
    <span>${cantidad}</span>
    <button class="qty-btn" type="button" data-cart-change="1" aria-label="Agregar una unidad de ${nombre}">+</button>
  </div>`;
}

function actualizarCantidadesVitrina(){
  for(const control of document.querySelectorAll(".product-action")){
    const producto = productos.find(item => String(item.id) === control.dataset.sku);
    if(!producto) continue;
    const cantidad = carrito.find(item => item.id === producto.id)?.cantidad || 0;
    if(control.dataset.cantidad === String(cantidad)) continue;
    const foco = control.contains(document.activeElement) ? document.activeElement.dataset.cartChange : undefined;
    control.dataset.cantidad = cantidad;
    control.innerHTML = accionesDeProducto(producto, cantidad);
    if(foco){
      (control.querySelector(`[data-cart-change="${foco}"]`) || control.querySelector("button")).focus({ preventScroll: true });
    }
  }
}

function renderFotoProducto(producto) {
  const nombre = escapeHtml(producto.nombre);
  const imagen = escapeHtml(obtenerImagenProducto(producto));
  return `<button type="button" class="product-photo-button" data-product-detail="${escapeHtml(producto.id)}"
    aria-label="Ver ficha de ${nombre}" aria-haspopup="dialog">
    <img src="${imagen}" alt="${nombre}" loading="lazy" decoding="async">
  </button>`;
}

function abrirFichaProducto(id) {
  const producto = productos.find(p => String(p.id) === id);
  if (!producto || !tiendaSeleccionada) return;

  const ficha = document.getElementById("product-detail");
  const imagen = document.getElementById("product-detail-image");
  const accion = document.getElementById("product-detail-action");
  const linea = nombreLinea(producto);
  const categoria = normalizarCategoria(producto.categoria);
  const disponible = producto.disponible_en_tienda !== false;

  document.getElementById("product-detail-title").textContent = producto.nombre;
  imagen.alt = producto.nombre;
  imagen.src = obtenerImagenProducto(producto);
  document.getElementById("product-detail-category").textContent =
    [linea, categoria === "Frios" ? "Fríos" : categoria].filter(Boolean).join(" · ");
  document.getElementById("product-detail-price").textContent = `$${producto.precio}`;
  document.getElementById("product-detail-availability").textContent =
    `${disponible ? "Disponible" : "Agotado"} en ${tiendaSeleccionada.nombre}`;
  accion.textContent = disponible ? "Agregar" : "Avísame cuando regrese";
  accion.onclick = () => {
    ficha.close();
    agregarCarrito(producto.id);
  };
  ficha.showModal();
}

function render(){

  const cont =
    document.getElementById("productos");

  cont.innerHTML = "";

  const categoryNav =
    document.getElementById("category-nav");

  categoryNav.innerHTML = "";

  const productosVisibles =
    productos.filter(p=>{
      if(filtroCategoria && normalizarCategoria(p.categoria) !== filtroCategoria && !(
        filtroCategoria === "Para compartir" && PRODUCTOS_PARA_COMPARTIR.has(p.id)
      )) return false;
      if(!coincideLinea(p, filtroLinea)) return false;
      if(!busquedaProducto) return true;

      return [
        p.nombre,
        p.descripcion,
        p.categoria,
        nombreLinea(p),
        p.id
      ].some(valor =>
        normalizarTexto(valor).includes(busquedaProducto)
      );
    });

  const destacado = productos.find(p => p.id === "S04");
  const precioDestacado = document.getElementById("featured-price");
  precioDestacado.hidden = !destacado;
  precioDestacado.textContent = destacado ? `$${destacado.precio}` : "";
  document.getElementById("results").textContent =
    `${productosVisibles.length} ${productosVisibles.length === 1 ? "producto" : "productos"}`;
  for(const boton of document.querySelectorAll("#categorias [data-category]")){
    boton.setAttribute("aria-pressed", String(boton.dataset.category === filtroCategoria));
  }
  for(const boton of document.querySelectorAll(".filters [data-linea]")){
    boton.setAttribute("aria-pressed", String(boton.dataset.linea === filtroLinea));
  }
  document.getElementById("clear-category").hidden = !filtroCategoria;

  const mostrarMuestra = !mostrarCatalogoCompleto && !filtroCategoria && !filtroLinea &&
    !busquedaProducto && productosVisibles.length > LIMITE_VITRINA;
  document.getElementById("catalog-more").hidden = !mostrarMuestra;

  if(productosVisibles.length === 0){
    cont.innerHTML = `
      <div class="empty-products">
        No encontramos productos con esa busqueda.
      </div>
    `;
    return;
  }

  const disponibles = productosVisibles.filter(p => p.disponible_en_tienda !== false);
  const agotados = productosVisibles.filter(p => p.disponible_en_tienda === false);
  const productosDisponibles = mostrarMuestra ? disponibles.slice(0, LIMITE_VITRINA) : disponibles;
  const productosAgotados = mostrarMuestra ? agotados.slice(0, LIMITE_VITRINA - productosDisponibles.length) : agotados;

  const categorias = {};

  productosDisponibles.forEach(p=>{

    const categoria =
      filtroCategoria || normalizarCategoria(p.categoria);

    if(!categorias[categoria]){
      categorias[categoria] = [];
    }

    categorias[categoria].push(p);
  });

  const nombresCategorias = {
    Individual: "Individual",
    "Para compartir": "Para compartir",
    Frios: "Fr&iacute;os",
    "De temporada": "De temporada",
    PedEsp: "Para compartir",
    Temporada: "De temporada",
    Muffin: "Individual",
    Rebanada: "Fr&iacute;os",
    Pan: "Individual"
  };

  const titulosCategorias = {
    Individual: "Panader&iacute;a y reposter&iacute;a individual",
    "Para compartir": "Panader&iacute;a y reposter&iacute;a para compartir",
    Frios: "Fr&iacute;os",
    "De temporada": "De temporada"
  };

  const ordenCategorias = [
    "Individual",
    "Para compartir",
    "Frios",
    "De temporada"
  ];

  const categoriasOrdenadas =
    Object.keys(categorias).sort((a,b)=>{
      const indexA = ordenCategorias.indexOf(a);
      const indexB = ordenCategorias.indexOf(b);

      return (
        (indexA === -1 ? 999 : indexA) -
        (indexB === -1 ? 999 : indexB)
      );
    });

  categoriasOrdenadas.forEach(cat=>{

    const nombreVisual =
      nombresCategorias[cat] || cat;

    const tituloVisual =
      titulosCategorias[cat] || nombreVisual;

    const catId =
      crearCategoriaId(cat);

    categoryNav.innerHTML += `
      <button
        class="category-link"
        data-target="cat-${catId}"
      >
        ${nombreVisual}
      </button>
    `;

    cont.innerHTML += `
      <section
        class="categoria-section"
        id="cat-${catId}"
      >
        <h2 class="categoria-title">
          ${tituloVisual}
        </h2>
        <div class="categoria-grid"></div>
      </section>
    `;

    const grid =
      cont.querySelector(
        `#cat-${catId} .categoria-grid`
      );

    categorias[cat].forEach(p=>{

      const idSeguro = escapeHtml(p.id);
      const cantidad = carrito.find(item => item.id === p.id)?.cantidad || 0;

      grid.innerHTML += `
        <div class="card">
          ${renderFotoProducto(p)}
          <div class="info">
            <p class="product-line">${escapeHtml(nombreLinea(p))}</p>
            <button type="button" class="product-name-button" data-product-detail="${idSeguro}" aria-haspopup="dialog">
              <span class="nombre">${escapeHtml(p.nombre)}</span>
            </button>
            <div class="desc">${escapeHtml(p.descripcion || '')}</div>
            <div class="product-buy">
              <span class="precio">$${escapeHtml(p.precio)}</span>
              <div class="product-action" data-sku="${idSeguro}" data-cantidad="${cantidad}">
                ${accionesDeProducto(p, cantidad)}
              </div>
            </div>
          </div>
        </div>
      `;

    });

  });

  if(productosAgotados.length){
    categoryNav.innerHTML += `
      <button
        class="category-link"
        data-target="cat-agotados"
      >
        Agotados
      </button>
    `;

    cont.innerHTML += `
      <section
        class="categoria-section agotados-section"
        id="cat-agotados"
      >
        <h2 class="categoria-title">Temporalmente agotados</h2>
        <p class="agotados-intro">
          Estos productos volver&aacute;n pronto. Elige uno y d&eacute;janos tu WhatsApp;
          te enviaremos un solo aviso cuando regrese a la sucursal seleccionada.
        </p>
        <div class="categoria-grid"></div>
      </section>
    `;

    const gridAgotados = cont.querySelector(
      "#cat-agotados .categoria-grid"
    );

    productosAgotados.forEach(p => {
      const idSeguro = escapeHtml(p.id);
      gridAgotados.innerHTML += `
        <div class="card card-agotado">
          <span class="stock-badge">Temporalmente agotado</span>
          ${renderFotoProducto(p)}
          <div class="info">
            <p class="product-line">${escapeHtml(nombreLinea(p))}</p>
            <button type="button" class="product-name-button" data-product-detail="${idSeguro}" aria-haspopup="dialog">
              <span class="nombre">${escapeHtml(p.nombre)}</span>
            </button>
            <div class="desc">${escapeHtml(p.descripcion || '')}</div>
            <div class="precio">$${escapeHtml(p.precio)}</div>
            <button
              class="notify-product-btn"
              type="button"
              onclick="abrirAvisoReposicion('${idSeguro}')"
            >
              Av&iacute;same cuando regrese
            </button>
          </div>
        </div>
      `;
    });
  }

  categoryNav.innerHTML += `
    <button
      class="category-link"
      data-target="personalizados"
    >
      Pedidos personalizados
    </button>
  `;

}

function agregarCarrito(id){

  const producto =
    productos.find(p => p.id === id);

  if(!producto) return;

  if(producto.disponible_en_tienda === false){
    abrirAvisoReposicion(id);
    return;
  }

  const existente =
    carrito.find(item => item.id === id);

  if(existente){
    existente.cantidad++;
  }else{
    carrito.push({
      id,
      cantidad: 1,
      producto
    });
  }

  actualizarCarrito();

}

function abrirAvisoReposicion(id){
  const producto = productos.find(p => p.id === id);

  if(!producto || !tiendaSeleccionada || !notifyModal) return;

  productoAvisoSeleccionado = producto;
  const cliente = obtenerClientePersonalizado();
  const nombreCheckout = document.getElementById("cliente-nombre");

  notifyProductName.textContent = producto.nombre || id;
  notifyStoreName.textContent = `Sucursal ${tiendaSeleccionada.nombre}`;
  notifyName.value =
    (nombreCheckout && nombreCheckout.value.trim()) ||
    cliente.nombre_completo ||
    cliente.nombre ||
    "";
  telefonoAviso.cargar(telefonoPedido.leer()?.number || cliente.telefono || "");
  notifyConsent.checked = false;
  notifyStatus.textContent = "";
  notifyStatus.className = "notify-status";
  notifySubmit.textContent = "Registrar aviso";
  notifySubmit.disabled = false;
  notifySubmit.dataset.completed = "false";
  notifyName.disabled = false;
  telefonoAviso.pais.disabled = false;
  notifyPhone.disabled = false;
  notifyConsent.disabled = false;
  notifyModal.classList.add("show");
  notifyModal.setAttribute("aria-hidden", "false");

  setTimeout(() => {
    (notifyName.value ? notifyPhone : notifyName).focus();
  }, 50);
}

function cerrarAvisoReposicion(){
  if(!notifyModal) return;
  notifyModal.classList.remove("show");
  notifyModal.setAttribute("aria-hidden", "true");
  productoAvisoSeleccionado = null;
}

async function registrarAvisoReposicion(){
  if(notifySubmit.dataset.completed === "true"){
    cerrarAvisoReposicion();
    return;
  }

  if(!productoAvisoSeleccionado || !tiendaSeleccionada) return;

  const nombre = notifyName.value.trim();
  const telefono = telefonoAviso.leer()?.number;

  notifyStatus.className = "notify-status";

  if(nombre.length < 2){
    notifyStatus.textContent = "Ingresa tu nombre.";
    notifyName.focus();
    return;
  }

  if(!telefono){
    notifyStatus.textContent = "Revisa el país y el número de WhatsApp.";
    notifyPhone.focus();
    return;
  }

  if(!notifyConsent.checked){
    notifyStatus.textContent = "Marca la autorización para poder enviarte el aviso.";
    notifyConsent.focus();
    return;
  }

  notifySubmit.disabled = true;
  notifySubmit.textContent = "Registrando...";
  notifyStatus.textContent = "";

  try{
    const respuesta = await fetch(SCRIPT_URL, {
      method: "POST",
      body: JSON.stringify({
        action: "registrarAvisoReposicion",
        key: FRONTEND_KEY,
        id_tienda: tiendaSeleccionada.id_tienda,
        id_producto: productoAvisoSeleccionado.id,
        nombre,
        whatsapp: telefono,
        consentimiento: true
      })
    });
    const data = await respuesta.json();

    if(!data.ok){
      notifyStatus.textContent = data.error || "No pudimos registrar el aviso.";
      notifySubmit.disabled = false;
      notifySubmit.textContent = "Registrar aviso";
      return;
    }

    notifyStatus.textContent = data.ya_registrado
      ? "Ya teníamos registrado este aviso. Te contactaremos cuando regrese."
      : "¡Listo! Te enviaremos un mensaje cuando este producto regrese a esta sucursal.";
    notifyStatus.className = "notify-status success";
    notifySubmit.textContent = "Entendido";
    notifySubmit.disabled = false;
    notifySubmit.dataset.completed = "true";
    notifyName.disabled = true;
    telefonoAviso.pais.disabled = true;
    notifyPhone.disabled = true;
    notifyConsent.disabled = true;
  }catch(error){
    console.error(error);
    notifyStatus.textContent = "No pudimos conectar. Intenta nuevamente.";
    notifySubmit.disabled = false;
    notifySubmit.textContent = "Registrar aviso";
  }
}

function cambiarCantidad(index, delta){

  carrito[index].cantidad += delta;

  if(carrito[index].cantidad <= 0){
    carrito.splice(index, 1);
  }

  actualizarCarrito();

}

function eliminarDelCarrito(index){
  carrito.splice(index, 1);
  actualizarCarrito();
}

function actualizarCarrito(){

  const totalItems =
    carrito.reduce(
      (acc, item) => acc + item.cantidad,
      0
    );

  document.getElementById("cart-count")
    .innerText = totalItems;

  const cartItems =
    document.getElementById("cart-items");

  const cartTotal =
    document.getElementById("cart-total");

  cartItems.innerHTML = "";

  let total = 0;

  carrito.forEach((item, index)=>{

    const p = item.producto;
    const subtotal =
      Number(p.precio) * item.cantidad;

    total += subtotal;

    cartItems.innerHTML += `
      <div class="cart-item">
        <img src="${obtenerImagenProducto(p)}">
        <div class="cart-item-info">
          <div class="cart-item-name">
            ${p.nombre}
          </div>
          <div class="qty-controls">
            <button
              class="qty-btn"
              onclick="cambiarCantidad(${index},-1)"
            >-</button>
            <span>${item.cantidad}</span>
            <button
              class="qty-btn"
              onclick="cambiarCantidad(${index},1)"
            >+</button>
          </div>
          <div class="cart-item-price">
            $${subtotal}
          </div>
          <button
            class="remove-btn"
            onclick="eliminarDelCarrito(${index})"
          >
            Eliminar
          </button>
        </div>
      </div>
    `;

  });

  cartTotal.innerText = `$${total}`;

  guardarCarrito();
  actualizarCantidadesVitrina();
  actualizarCotizacionEnvio();

}

function carritoTienePedidoEspecial(){

  return carrito.some(item =>
    item.producto.pedido_especial === true ||
    item.producto.categoria === "PedEsp"
  );
}

function abrirCheckout(){
  if(carrito.length === 0){
    alert("Tu carrito esta vacio");
    return;
  }

  const aviso =
    document.getElementById("pedido-especial-aviso");

  aviso.classList.toggle("hidden", !carritoTienePedidoEspecial());

  ajustarModoEntregaSucursal();
  checkoutModal.classList.add("show");
  actualizarHorarioPedido();
  if(document.getElementById("tipo-entrega").value === "domicilio"){
    sincronizarMapaConUbicacion();
  }
  actualizarCotizacionEnvio();
}

function cerrarCheckout(){
  if(registroPedidoEnProceso) return;
  if(validacionPedidoEnProceso) datosEditadosDuranteRevision = true;
  checkoutModal.classList.remove("show");
  cancelarBusquedaEntrega();
}

document.querySelector(".checkout-btn")
  .addEventListener("click", abrirCheckout);

closeCheckout.addEventListener(
  "click",
  cerrarCheckout
);

if(closeNotify){
  closeNotify.addEventListener(
    "click",
    cerrarAvisoReposicion
  );
}

if(notifySubmit){
  notifySubmit.addEventListener(
    "click",
    registrarAvisoReposicion
  );
}

if(notifyModal){
  notifyModal.addEventListener("click", e => {
    if(e.target === notifyModal) cerrarAvisoReposicion();
  });
}

document.addEventListener("keydown", e => {
  if(e.key === "Escape" && notifyModal && notifyModal.classList.contains("show")){
    cerrarAvisoReposicion();
  }
});

if(storeSelect){
  storeSelect.addEventListener("change", e=>{
    const sucursalTelefonica = e.target.selectedOptions[0]?.dataset.sucursal;
    if(sucursalTelefonica){
      if(tiendaSeleccionada) storeSelect.value = tiendaSeleccionada.id_tienda;
      document.getElementById(`ficha-sucursal-${sucursalTelefonica}`)?.scrollIntoView({ block: "start" });
      return;
    }
    seleccionarTienda(e.target.value);
  });
}

if(checkoutTienda){
  checkoutTienda.addEventListener("change", e=>{
    seleccionarTienda(e.target.value);
  });
}

if(btnLocation){
  btnLocation.addEventListener("click", ()=>{
    localStorage.removeItem("pande_tienda");
    detectarTiendaCercana();
  });
}

if(productSearch){
  productSearch.addEventListener("input", e=>{
    busquedaProducto = normalizarTexto(e.target.value.trim());
    render();
  });
}

document.getElementById("header-search").addEventListener("click", () => {
  productSearch.focus({ preventScroll: true });
});

document.getElementById("show-all-products").addEventListener("click", () => {
  mostrarCatalogoCompleto = true;
  render();
});

const helpDialog = document.getElementById("help-dialog");
const helpQuestion = document.getElementById("help-question");
const helpAnswer = document.getElementById("help-answer");
const helpWhatsapp = document.getElementById("help-whatsapp");

document.getElementById("open-help").addEventListener("click", () => {
  document.getElementById("help-store").textContent = tiendaSeleccionada?.nombre || "";
  helpQuestion.value = "";
  helpAnswer.textContent = "";
  prepararConsultaWhatsapp("");
  helpDialog.showModal();
});

document.getElementById("help-form").addEventListener("submit", event => {
  event.preventDefault();
  responderAyuda(helpQuestion.value.trim());
});

function prepararConsultaWhatsapp(pregunta){
  const telefono = obtenerWhatsappTienda(tiendaSeleccionada);
  helpWhatsapp.hidden = !telefono;
  if(telefono){
    const mensaje = pregunta ? `Hola, tengo esta consulta sobre el catálogo de Pandé: ${pregunta}` : "Hola, tengo una consulta sobre el catálogo de Pandé.";
    helpWhatsapp.href = `https://wa.me/${telefono}?text=${encodeURIComponent(mensaje)}`;
  }
}

function responderAyuda(pregunta){
  const texto = normalizarTexto(pregunta);
  if(!texto) return;

  prepararConsultaWhatsapp(pregunta);
  helpAnswer.replaceChildren();
  if(/horario|abren|cierran|a que hora/.test(texto)){
    const portada = [...document.querySelectorAll(".store-cover")].find(cover => cover.dataset.branch === tiendaSeleccionada?.id_tienda);
    const horario = portada?.closest(".store-card")?.querySelector(".store-hours")?.innerText;
    helpAnswer.textContent = horario ? horario.replace(/\n/g, " · ") : "Consulta el horario directamente con la sucursal.";
    return;
  }

  const linea = texto.includes("keto") ? "keto" : texto.includes("vegan") ? "vegano" : texto.includes("sin azucar") ? "sinazucar" : "";
  const terminos = texto.split(/[^a-z0-9]+/).filter(palabra => palabra.length > 3);
  const opciones = productos.filter(p => p.disponible_en_tienda !== false && (
    linea ? coincideLinea(p, linea) : terminos.some(palabra => normalizarTexto(p.nombre).includes(palabra))
  )).slice(0, 3);
  if(!opciones.length){
    helpAnswer.textContent = "Puedes consultar con la sucursal para confirmar opciones y disponibilidad.";
    return;
  }
  const lista = document.createElement("ul");
  for(const producto of opciones){
    const item = document.createElement("li");
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "text-link";
    boton.dataset.productDetail = producto.id;
    boton.textContent = `${producto.nombre} · $${producto.precio}`;
    item.append(boton);
    lista.append(item);
  }
  helpAnswer.append("Disponible en esta sucursal", lista);
}

document.addEventListener("click",(e)=>{

  const productDetail = e.target.closest("[data-product-detail]");
  if(productDetail && productos.some(p => String(p.id) === productDetail.dataset.productDetail)){
    e.preventDefault();
    if(helpDialog.open) helpDialog.close();
    abrirFichaProducto(productDetail.dataset.productDetail);
    return;
  }

  const categoria = e.target.closest("#categorias [data-category]");
  if(categoria){
    filtroCategoria = categoria.dataset.category === filtroCategoria ? "" : categoria.dataset.category;
    filtroLinea = "";
    busquedaProducto = "";
    productSearch.value = "";
    render();
    document.getElementById("catalogo").scrollIntoView({ block: "start" });
    return;
  }

  const linea = e.target.closest(".filters [data-linea]");
  if(linea){
    filtroLinea = linea.dataset.linea;
    render();
    return;
  }

  if(e.target.closest("#clear-category")){
    filtroCategoria = "";
    render();
    return;
  }

  const accionCarrito = e.target.closest("[data-cart-change]");
  if(accionCarrito){
    const id = accionCarrito.closest(".product-action").dataset.sku;
    if(accionCarrito.dataset.cartChange === "1"){
      const producto = productos.find(p => String(p.id) === id);
      if(producto) agregarCarrito(producto.id);
    }else{
      const indice = carrito.findIndex(item => String(item.id) === id);
      if(indice !== -1) cambiarCantidad(indice, -1);
    }
    return;
  }

  const sucursal = e.target.closest("[data-choose-store]");
  if(sucursal && tiendas.some(tienda => tienda.id_tienda === sucursal.dataset.chooseStore)){
    e.preventDefault();
    seleccionarTienda(sucursal.dataset.chooseStore);
    document.getElementById("catalogo").scrollIntoView({ block: "start" });
    return;
  }

  const sugerencia = e.target.closest("[data-help-query]");
  if(sugerencia){
    responderAyuda(sugerencia.dataset.helpQuery);
    return;
  }

  const btn =
    e.target.closest(".category-link");

  if(!btn) return;

  const target = btn.dataset.target;

  const section =
    document.getElementById(target);

  if(section){
    section.scrollIntoView({
      behavior: "auto",
      block: "start"
    });
  }

});

let categoriaActiva = "";
let scrollPendiente = false;

window.addEventListener("scroll",()=>{

  if(scrollPendiente) return;

  scrollPendiente = true;

  requestAnimationFrame(()=>{

    const sections =
      document.querySelectorAll(".categoria-section");

    const links =
      document.querySelectorAll(".category-link");

    let current = "";

    sections.forEach(section=>{
      const top = section.offsetTop - 180;
      if(scrollY >= top){
        current = section.id;
      }
    });

    const cercaDelFinal =
      window.innerHeight + window.scrollY >=
      document.documentElement.scrollHeight - 8;

    if(cercaDelFinal && sections.length){
      current = sections[sections.length - 1].id;
    }

    if(current && current !== categoriaActiva){

      categoriaActiva = current;

      links.forEach(link=>{
        link.classList.toggle("active", link.dataset.target === current);
      });

    }

    scrollPendiente = false;

  });

});

selectorFechaPedido.addEventListener("change", actualizarHorarioPedido);
selectorFechaPedido.addEventListener("focus", actualizarHorarioPedido);
fechaEntregaPedido.addEventListener("change", actualizarHorarioPedido);

document.getElementById("tipo-entrega")
  .addEventListener("change",(e)=>{

    invalidarCotizacionRuta();

    const wrapper =
      document.getElementById("direccion-wrapper");

    const tiendaWrapper =
      document.getElementById("checkout-tienda-wrapper");

    if(e.target.value === "domicilio"){

      wrapper.classList.remove("hidden");

      if(tiendaWrapper){
        tiendaWrapper.classList.remove("hidden");
      }

      if(checkoutTiendaHelp){
        checkoutTiendaHelp.textContent =
          "El envío se cotiza desde la sucursal que elijas. Pandé puede reasignar internamente la preparación sin cambiarte el precio.";
      }

      sincronizarMapaConUbicacion();

    }else{

      wrapper.classList.add("hidden");
      cancelarBusquedaEntrega();
      ocultarMapaEntrega();

      if(tiendaWrapper){
        tiendaWrapper.classList.remove("hidden");
      }

      if(checkoutTiendaHelp){
        checkoutTiendaHelp.textContent =
          "Elige la sucursal donde recogeras tu pedido.";
      }
    }

    actualizarOpcionesPago();
    actualizarHorarioPedido();
    actualizarCotizacionEnvio();
  });

function enfocarPasoRevision(elemento){
  elemento.focus({ preventScroll: true });
  elemento.scrollIntoView({ block: "center" });
}

function limpiarEstadoRevisionPedido(){
  estadoRevisionPedido.hidden = true;
  estadoRevisionPedido.textContent = "";
  if(campoRevisionPedido){
    campoRevisionPedido.classList.remove("error");
    campoRevisionPedido.removeAttribute("aria-invalid");
    campoRevisionPedido.removeAttribute("aria-errormessage");
    campoRevisionPedido = null;
  }
}

function mostrarPendienteRevision(mensaje, campo = null){
  if(campo){
    const fila = campo.closest(".date-field, .phone-fields") || campo;
    fila.after(estadoRevisionPedido);
    campoRevisionPedido = campo;
    campo.classList.add("error");
    campo.setAttribute("aria-invalid", "true");
    campo.setAttribute("aria-errormessage", estadoRevisionPedido.id);
  }else{
    progresoRevisionPedido.before(estadoRevisionPedido);
  }
  estadoRevisionPedido.hidden = false;
  estadoRevisionPedido.textContent = mensaje;
  enfocarPasoRevision(campo || estadoRevisionPedido);
}

async function validarPedido(){
  if(validacionPedidoEnProceso || registroPedidoEnProceso) return;
  limpiarEstadoRevisionPedido();
  actualizarHorarioPedido();

  const nombre = document.getElementById("cliente-nombre");
  const telefono = document.getElementById("cliente-telefono");
  const numeroWhatsapp = telefonoPedido.leer()?.number;
  const entrega = document.getElementById("tipo-entrega").value;
  const tipoFecha = selectorFechaPedido;
  const fechaEntrega = fechaEntregaPedido;
  const horaEntrega = horaEntregaPedido;
  const receptor = document.getElementById("receptor-nombre");
  const direccion = document.getElementById("cliente-direccion");
  const esEspecial = carritoTienePedidoEspecial();
  const metodoPago = document.getElementById("metodo-pago");

  if(entrega === "domicilio" && !direccion.value.trim()){
    mostrarPendienteRevision("Escribe la dirección de entrega.", direccion);
    return;
  }
  if(entrega === "domicilio" && !receptor.value.trim()){
    mostrarPendienteRevision("Indica el nombre de quien recibirá el pedido.", receptor);
    return;
  }
  if(tipoFecha.value === "programado" && !fechaEntrega.value){
    mostrarPendienteRevision("Selecciona la fecha de entrega.", fechaEntrega);
    return;
  }
  if(tipoFecha.value === "programado" && fechaEntrega.value < fechaEntrega.min){
    mostrarPendienteRevision(esEspecial
      ? "Los pedidos especiales requieren al menos tres días de anticipación."
      : "Elige una fecha a partir de hoy, en Mérida.", fechaEntrega);
    return;
  }
  if(tipoFecha.value === "programado" && !horaEntrega.value){
    if(horaEntrega.disabled){
      mostrarPendienteRevision("Elige otra fecha con horarios disponibles.", fechaEntrega);
    }else{
      mostrarPendienteRevision("Selecciona la hora de entrega.", horaEntrega);
    }
    return;
  }
  if(!nombre.value.trim()){
    mostrarPendienteRevision("Escribe tu nombre completo.", nombre);
    return;
  }
  if(!numeroWhatsapp){
    mostrarPendienteRevision("Revisa el país y el número de WhatsApp.", telefono);
    return;
  }
  if(esPagoTarjetaEnLinea(metodoPago.value)){
    mostrarPendienteRevision("El pago con tarjeta en línea aún no está disponible. Elige efectivo o transferencia.", metodoPago);
    return;
  }

  let tienda = obtenerTiendaCotizacion();
  if(!tienda){
    mostrarPendienteRevision("Elige la sucursal para continuar.", checkoutTienda);
    return;
  }
  const notas = document.getElementById("cliente-notas").value;
  const total = obtenerSubtotalCarrito();

  let cotizacionEnvio = null;

  datosEditadosDuranteRevision = false;
  validacionPedidoEnProceso = true;
  actualizarEstadoBotonesCotizacion();

  try{
    if(entrega === "domicilio"){
      if(!extraerCoordenadasUbicacion(clienteUbicacion.value)){
        if(deliverySearchResults.hidden && !btnDeliverySearch.disabled){
          enfocarPasoRevision(btnDeliverySearch);
          await buscarDireccionEntrega();
        }
        if(!checkoutModal.classList.contains("show") || datosEditadosDuranteRevision) return;
        if(!extraerCoordenadasUbicacion(clienteUbicacion.value)){
          const coincidencia = deliverySearchResults.querySelector("button");
          if(coincidencia && !deliverySearchResults.hidden){
            enfocarPasoRevision(coincidencia);
          }else if(!deliverySearchStatus.hidden){
            deliverySearchStatus.scrollIntoView({ block: "center" });
          }
          return;
        }
      }

      if(!ubicacionEntregaConfirmada()){
        sincronizarMapaConUbicacion();
        if(deliveryMapWrap.classList.contains("hidden")){
          mostrarPendienteRevision("El mapa no está disponible. Reintenta o elige recoger en tienda.");
          return;
        }
        deliveryMapStatus.textContent = "Verifica el marcador y pulsa «Confirmar punto de entrega» para calcular el envío.";
        enfocarPasoRevision(btnConfirmDeliveryMap);
        return;
      }

      const rutaCalculada = await asegurarCotizacionRuta();
      if(!checkoutModal.classList.contains("show")) return;
      if(datosEditadosDuranteRevision){
        mostrarPendienteRevision("Cambiaste un dato del pedido. Pulsa «Revisar pedido» para actualizar el resumen.");
        return;
      }

      if(!rutaCalculada){
        mostrarPendienteRevision("No pudimos calcular el envío. Verifica el punto de entrega o pulsa «Revisar pedido» para reintentar.");
        return;
      }

      cotizacionEnvio = rutaCalculada;
      tienda = tiendas.find(
        item => item.id_tienda === rutaCalculada.idTienda
      ) || tienda;
    }else{
      cotizacionEnvio = {
        clave: `pickup|${tienda.id_tienda}`,
        idTienda: tienda.id_tienda,
        nombreTienda: tienda.nombre,
        costo: 0,
        distanciaKm: null,
        sujetoConfirmacion: false,
        metodo: "recoger_en_tienda",
        generadoEn: new Date().toISOString()
      };
    }
  }catch(_){
    if(checkoutModal.classList.contains("show")){
      mostrarPendienteRevision("No pudimos revisar el pedido. Inténtalo de nuevo.");
    }
    return;
  }finally{
    validacionPedidoEnProceso = false;
    actualizarEstadoBotonesCotizacion();
  }

  if(telefonoPedido.leer()?.number !== numeroWhatsapp ||
    entrega !== document.getElementById("tipo-entrega").value ||
    (entrega === "domicilio" && !ubicacionEntregaConfirmada())){
    mostrarPendienteRevision("Cambiaste un dato del pedido. Pulsa «Revisar pedido» para actualizar el resumen.");
    return;
  }

  cotizacionPedidoConfirmada = Object.freeze({
    ...cotizacionEnvio
  });

  const costoEnvio =
    entrega === "domicilio" &&
    !cotizacionEnvio.sujetoConfirmacion
      ? cotizacionEnvio.costo
      : 0;

  const totalFinal =
    total + costoEnvio;

  let itemsHtml = "";

  carrito.forEach(item=>{
    const subtotal =
      Number(item.producto.precio) * item.cantidad;
    itemsHtml += `
      <div>
        ${escapeHtml(item.producto.nombre)}
        x${item.cantidad} -
        <strong>$${subtotal}</strong>
      </div>
    `;
  });

  const envioHtml =
    entrega === "domicilio"
      ? `<div>
          <strong>Recibe:</strong>
          ${escapeHtml(receptor.value.trim())}
         </div>
         <div>
          <strong>Dirección:</strong>
          ${escapeHtml(direccion.value.trim())}
         </div>
         <div>
           <a href="${escapeHtml(clienteUbicacion.value)}" target="_blank" rel="noopener noreferrer">
             Ver punto de entrega
           </a>
         </div>
         ${cotizacionEnvio.sujetoConfirmacion
           ? `<div>
                <strong>Envio:</strong>
                Sujeto a confirmacion por Pande
              </div>`
           : `<div>
                <strong>Distancia aprox.:</strong>
                ${cotizacionEnvio.distanciaKm.toFixed(1)} km
              </div>
              <div>
                <strong>Envio:</strong>
                $${costoEnvio}
              </div>`}`
      : "";

  document.getElementById("resumen-contenido")
    .innerHTML = `
      <div>
        <strong>Cliente:</strong>
        ${escapeHtml(nombre.value.trim())}
      </div>
      <div>
        <strong>WhatsApp:</strong>
        ${numeroWhatsapp}
      </div>
      <div>
        <strong>Entrega:</strong>
        ${entrega === "domicilio"
          ? "A domicilio"
          : "Recoger en tienda"}
      </div>
      <div>
        <strong>Sucursal:</strong>
        ${escapeHtml(tienda.nombre)}
      </div>
      ${tipoFecha.value === "programado"
        ? `<div>
            <strong>Fecha:</strong>
            ${fechaEntrega.value || "-"}
           </div>
           <div>
            <strong>Hora:</strong>
            ${horaEntrega.value || "-"}
           </div>`
        : ""}
      ${esEspecial
        ? `<div>
            <strong>Anticipo requerido:</strong>
            $${total * 0.5}
           </div>`
        : ""}
      ${envioHtml}
      <div>
        <strong>Pago:</strong> ${escapeHtml(metodoPago.value)}
      </div>
      <hr style="margin:8px 0;border:none;border-top:1px solid #ddd">
      ${itemsHtml}
      <div style="margin-top:6px">
        <strong>Productos: $${total}</strong>
      </div>
      ${entrega === "domicilio" && !cotizacionEnvio.sujetoConfirmacion
        ? `<div><strong>Total estimado: $${totalFinal}</strong></div>`
        : `<div><strong>Total: $${total}</strong></div>`}
      ${notas
        ? `<div><strong>Notas:</strong> ${escapeHtml(notas)}</div>`
        : ""}
    `;

  document.getElementById("resumen-pedido")
    .classList.remove("hidden");

  document.getElementById("btn-whatsapp")
    .classList.remove("hidden");

  document.getElementById("btn-confirmar")
    .classList.add("hidden");

  actualizarEstadoBotonesCotizacion();
  enfocarPasoRevision(document.getElementById("resumen-titulo"));
}

async function enviarPorWhatsapp(){
  if(registroPedidoEnProceso) return;
  const nombre =
    document.getElementById("cliente-nombre")
      .value.trim();

  const telefono = telefonoPedido.leer()?.number;
  if(!telefono){
    ocultarResumenPedidoPorCambio();
    await validarPedido();
    return;
  }

  const entrega =
    document.getElementById("tipo-entrega").value;

  const tipoFecha = selectorFechaPedido.value;
  const fechaEntrega = tipoFecha === "programado" ? fechaEntregaPedido.value : "";
  const horaEntrega = tipoFecha === "programado" ? horaEntregaPedido.value : "";

  const esEspecial =
    carritoTienePedidoEspecial();

  const direccion =
    document.getElementById("cliente-direccion")
      .value.trim();

  const ubicacion =
    document.getElementById("cliente-ubicacion")
      .value.trim();

  const receptor =
    document.getElementById("receptor-nombre")
      .value.trim();

  const tiendaActual = obtenerTiendaCotizacion();

  const coordsActuales = entrega === "domicilio"
    ? extraerCoordenadasUbicacion(ubicacion)
    : null;

  const claveActual = entrega === "domicilio"
    ? (coordsActuales && tiendaActual
        ? crearClaveRuta(coordsActuales, tiendaActual)
        : "")
    : `pickup|${tiendaActual ? tiendaActual.id_tienda : ""}`;

  const cotizacionEnvio = cotizacionPedidoConfirmada;

  if(
    !cotizacionEnvio ||
    !claveActual ||
    (entrega === "domicilio" && !ubicacionEntregaConfirmada()) ||
    cotizacionEnvio.clave !== claveActual ||
    !tiendaActual ||
    cotizacionEnvio.idTienda !== tiendaActual.id_tienda
  ){
    invalidarCotizacionRuta();
    actualizarCotizacionEnvio();
    alert(
      "La sucursal o la ubicación cambió después de revisar el pedido. Vuelve a calcular y revisar antes de enviarlo."
    );
    return;
  }

  const tienda = tiendas.find(
    item => item.id_tienda === cotizacionEnvio.idTienda
  ) || tiendaActual;

  const whatsappDestino = obtenerWhatsappTienda(tienda);

  if(!whatsappDestino){
    alert("La sucursal seleccionada todavía no tiene un WhatsApp configurado.");
    return;
  }

  const pago =
    document.getElementById("metodo-pago").value;

  const notas =
    document.getElementById("cliente-notas")
      .value.trim();

  const clientePersonalizado =
    obtenerClientePersonalizado();

  const sidAcceso =
    clientePersonalizado.sid ||
    sessionStorage.getItem("pande_sid") ||
    "";

  const leadId =
    clientePersonalizado.lead_id ||
    sessionStorage.getItem("pande_lead_id") ||
    "";

  const contactId =
    clientePersonalizado.contact_id ||
    sessionStorage.getItem("pande_contact_id") ||
    "";

  const costoEnvio =
    entrega === "domicilio" &&
    !cotizacionEnvio.sujetoConfirmacion
      ? cotizacionEnvio.costo
      : 0;

  const envioPorConfirmar =
    entrega === "domicilio" &&
    cotizacionEnvio.sujetoConfirmacion;

  let mensaje = `*Nuevo pedido Pande*\n\n`;
  mensaje += `Cliente: ${nombre}\n`;
  mensaje += `WhatsApp: ${telefono}\n`;
  mensaje += `Entrega: ${
    entrega === "domicilio"
      ? "A domicilio"
      : "Recoger en tienda"
  }\n`;
  mensaje += `Sucursal: ${
    tienda ? tienda.nombre : "No seleccionada"
  }\n`;

    if(tipoFecha === "programado" || esEspecial){
    mensaje += `Fecha: ${fechaEntrega || "Por confirmar"}\n`;
    mensaje += `Hora: ${horaEntrega || "Por confirmar"}\n`;
  }

  if(esEspecial){
    mensaje += `Anticipo requerido: 50%\n`;
  }

  if(entrega === "domicilio"){
    mensaje += `Recibe: ${receptor}\n`;
    mensaje += `Direccion: ${direccion}\n`;
    if(ubicacion){
      mensaje += `Ubicacion: ${ubicacion}\n`;
    }
    if(envioPorConfirmar){
      mensaje += `Envio: sujeto a confirmacion por Pande.\n`;
    }else{
      mensaje += `Envio: $${costoEnvio}\n`;
      mensaje += `Distancia aprox.: ${cotizacionEnvio.distanciaKm.toFixed(1)} km\n`;
    }
  }

  mensaje += `Pago: ${pago}\n`;
  mensaje += `\n*Productos:*\n`;

  let total = 0;

  carrito.forEach(item=>{
    const subtotal =
      Number(item.producto.precio) * item.cantidad;
    mensaje +=
      `- ${item.producto.nombre} x${item.cantidad} ($${subtotal})\n`;
    total += subtotal;
  });

  if(entrega === "domicilio" && !envioPorConfirmar){
    mensaje += `\nProductos: $${total}`;
    mensaje += `\nEnvio: $${costoEnvio}`;
    mensaje += `\n*Total estimado: $${total + costoEnvio}*`;
  }else if(envioPorConfirmar){
    mensaje += `\n*Productos: $${total}*`;
    mensaje += `\nEnvio sujeto a confirmacion.`;
  }else{
    mensaje += `\n*Total: $${total}*`;
  }

  if(notas){
    mensaje += `\n\nNotas: ${notas}`;
  }

  const notasPedido = [
    notas,
    entrega === "domicilio" && receptor
      ? `Recibe: ${receptor}`
      : "",
    envioPorConfirmar
      ? "Envio sujeto a confirmacion"
      : ""
  ].filter(Boolean).join(" | ");

  const pedido = {
    action: "registrarPedido",
    nombre: nombre,
    telefono: telefono,
    sid_acceso: sidAcceso,
    id_kommo: leadId,
    lead_id: leadId,
    contact_id: contactId,
    tipo_entrega: entrega === "domicilio"
      ? "Domicilio"
      : "Recoger",
    direccion_entrega: direccion,
    nombre_receptor: receptor,
    id_tienda: tienda ? tienda.id_tienda : "",
    nombre_tienda: tienda ? tienda.nombre : "",
    ubicacion_url: ubicacion,
    distancia_envio_km: cotizacionEnvio.distanciaKm,
    cotizacion_clave: cotizacionEnvio.clave,
    cotizacion_generada_en: cotizacionEnvio.generadoEn,
    cotizacion_metodo: cotizacionEnvio.metodo,
    cotizacion_id_tienda: cotizacionEnvio.idTienda,
    cotizacion_nombre_tienda: cotizacionEnvio.nombreTienda,
    cotizacion_origen_lat: cotizacionEnvio.tiendaLat,
    cotizacion_origen_lng: cotizacionEnvio.tiendaLng,
    cotizacion_destino_lat: cotizacionEnvio.destinoLat,
    cotizacion_destino_lng: cotizacionEnvio.destinoLng,
    envio_sujeto_confirmacion: envioPorConfirmar,
    fecha_entrega: fechaEntrega,
    hora_entrega: horaEntrega,
    es_personalizado: esEspecial,
    anticipo_pagado: 0,
    metodo_pago: pago,
    notas: notasPedido,
    subtotal: total,
    costo_envio: costoEnvio,
    productos: carrito.map(item => ({
      id: item.id,
      nombre: item.producto.nombre,
      categoria: item.producto.categoria,
      precio: item.producto.precio,
      qty: item.cantidad
    }))
  };
  // La misma solicitud conserva su identificador aunque se vuelva a cotizar la misma ruta.
  const claveIntento = JSON.stringify({ ...pedido, cotizacion_generada_en: "" });
  if(intentoRegistroPedido?.clave !== claveIntento){
    intentoRegistroPedido = { clave: claveIntento, id: crypto.randomUUID() };
  }
  pedido.solicitud_id = intentoRegistroPedido.id;

  const btnRegistrar = document.getElementById("btn-whatsapp");
  const controles = [...checkoutModal.querySelectorAll("button, input, select, textarea")]
    .filter(control => !control.disabled);
  registroPedidoEnProceso = true;
  controles.forEach(control => { control.disabled = true; });
  btnRegistrar.textContent = "Registrando pedido…";
  estadoRegistroPedido.hidden = true;
  let registrado;
  let horarioRechazado;
  try{
    const respuesta = await fetch(SCRIPT_URL, {
      method: "POST",
      body: JSON.stringify(pedido)
    });
    if(!respuesta.ok) throw new Error("El servidor no confirmó el pedido");
    const datos = await respuesta.json();
    if(datos.ok && datos.id_pedido){
      registrado = datos;
    }else if(["SUCURSAL_FUERA_DE_HORARIO", "HORARIO_PEDIDO_INVALIDO"].includes(datos.codigo)){
      horarioRechazado = datos;
    }else{
      estadoRegistroPedido.textContent = datos.error || "No pudimos comprobar el registro. Reintenta con los mismos datos.";
      estadoRegistroPedido.hidden = false;
    }
  }catch(_){
    estadoRegistroPedido.textContent = "No pudimos comprobar el registro. Pulsa «Reintentar registro» con los mismos datos.";
    estadoRegistroPedido.hidden = false;
  }finally{
    registroPedidoEnProceso = false;
    controles.forEach(control => { control.disabled = false; });
    btnRegistrar.textContent = registrado ? "Registrar pedido" : "Reintentar registro";
    actualizarEstadoBotonesCotizacion();
  }
  if(horarioRechazado){
    tiendaActual.horario_pedidos = horarioRechazado.horario_pedidos;
    diferenciaRelojPedido = horarioRechazado.hora_servidor - Date.now();
    ocultarResumenPedidoPorCambio();
    actualizarHorarioPedido();
    mostrarPendienteRevision(horarioRechazado.error,
      !horaEntregaPedido.disabled && fechaEntregaPedido.value ? horaEntregaPedido : fechaEntregaPedido);
    return;
  }
  if(!registrado) return;

  const totalRegistrado = Number(registrado.total);
  const totalDistinto = Number.isFinite(totalRegistrado) &&
    Math.abs(totalRegistrado - (total + costoEnvio)) > 0.01;
  const comprobante = {
    folio: String(registrado.id_pedido),
    sucursal: tienda.nombre,
    destino: whatsappDestino,
    total: Number.isFinite(totalRegistrado) ? totalRegistrado : null,
    totalDistinto
  };
  ultimoPedido = {
    ...comprobante,
    mensaje: totalDistinto
      ? `Hola, quiero confirmar el importe del pedido ${comprobante.folio}.`
      : `*Pedido: ${comprobante.folio}*\n${mensaje}`
  };
  try{
    sessionStorage.setItem(COMPROBANTE_PEDIDO_KEY, JSON.stringify(comprobante));
  }catch(_){}
  intentoRegistroPedido = null;
  carrito = [];
  actualizarCarrito();
  cerrarCheckout();
  limpiarFormulario();
  cartDrawer.classList.remove("open");
  overlay.classList.remove("show");

  btnUltimoPedido.hidden = false;
  mostrarComprobantePedido();
}

function mostrarComprobantePedido(){
  if(!ultimoPedido || comprobantePedido.open) return;
  const { folio, sucursal, destino, total, totalDistinto, mensaje } = ultimoPedido;
  comprobantePedido.querySelector("#pedido-registrado-folio").textContent = folio;
  comprobantePedido.querySelector("#pedido-registrado-sucursal").textContent =
    `${sucursal} recibió el pedido en su panel. La sucursal confirmará la disponibilidad y la entrega.`;
  const importe = comprobantePedido.querySelector("#pedido-registrado-total");
  importe.hidden = total === null;
  importe.textContent = total === null ? "" : (totalDistinto
    ? `Total registrado: $${total}. Consulta el importe con la sucursal.`
    : `Total: $${total}`);
  const texto = mensaje || `Hola, te comparto mi pedido de Pandé con folio ${folio}.`;
  comprobantePedido.querySelector("#pedido-registrado-whatsapp").href =
    `https://wa.me/${destino}?text=${encodeURIComponent(texto)}`;
  mensajeComprobante.value = texto;
  mensajeComprobante.hidden = true;
  estadoCopiaComprobante.hidden = true;
  comprobantePedido.showModal();
}

document.getElementById("pedido-registrado-copiar").addEventListener("click", async () => {
  try{
    await navigator.clipboard.writeText(mensajeComprobante.value);
    estadoCopiaComprobante.textContent = "Mensaje copiado. Pégalo en el WhatsApp de la sucursal y pulsa «Enviar».";
  }catch(_){
    mensajeComprobante.hidden = false;
    mensajeComprobante.focus();
    mensajeComprobante.select();
    estadoCopiaComprobante.textContent = "Copia el texto seleccionado y envíalo por WhatsApp.";
  }
  estadoCopiaComprobante.hidden = false;
});

function limpiarFormulario(){

  document.getElementById("cliente-nombre")
    .value = "";

  telefonoPedido.cargar("");

  document.getElementById("receptor-nombre")
    .value = "";

  document.getElementById("cliente-direccion")
    .value = "";

  document.getElementById("cliente-ubicacion")
    .value = "";

    document.getElementById("tipo-fecha")
    .value = "hoy";

  document.getElementById("fecha-entrega")
    .value = "";

  actualizarTextoFecha();
  
  document.getElementById("hora-entrega")
    .value = "";

  document.getElementById("fecha-wrapper")
    .classList.add("hidden");

  document.getElementById("pedido-especial-aviso")
    .classList.add("hidden");

  document.getElementById("cliente-notas")
    .value = "";

  document.getElementById("tipo-entrega")
    .value = "pickup";

  actualizarOpcionesPago();

  cancelarBusquedaEntrega();
  deliveryLink.value = "";
  deliveryLinkOptions.open = false;
  ubicacionGeneradaPorDireccion = false;
  marcarUbicacionEntregaPendiente();
  ocultarMapaEntrega();

  document.getElementById("direccion-wrapper")
    .classList.add("hidden");

  actualizarCotizacionEnvio();

  document.getElementById("checkout-tienda-wrapper")
    .classList.remove("hidden");

  document.getElementById("resumen-pedido")
    .classList.add("hidden");

  document.getElementById("btn-whatsapp")
    .classList.add("hidden");

  document.getElementById("btn-confirmar")
    .classList.remove("hidden");

  limpiarEstadoRevisionPedido();

}

function abrirCalendarioFecha(){

  const input =
    document.getElementById("fecha-entrega");

  if(!input) return;

  if(typeof input.showPicker === "function"){
    input.showPicker();
  }else{
    input.focus();
    input.click();
  }
}

function actualizarTextoFecha(){

  const input =
    document.getElementById("fecha-entrega");

  const placeholder =
    document.getElementById("fecha-placeholder");

  const field =
    document.getElementById("fecha-field");

  if(!input || !placeholder || !field) return;

  if(!input.value){
    placeholder.textContent = "Selecciona la fecha";
    field.classList.remove("has-value");
    return;
  }

  const [year, month, day] =
    input.value.split("-");

  placeholder.textContent =
    `${day}/${month}/${year}`;

  field.classList.add("has-value");
}

function franjaPedido(horario, fecha, domicilio){
  const domingo = new Date(`${fecha}T00:00:00Z`).getUTCDay() === 0;
  const franja = domingo ? horario?.domingo : horario?.lunes_sabado;
  if(!franja) return null;
  const [apertura, cierre] = franja;
  const ultimaHora = domicilio ? Math.min(cierre - 1, horario.limite_envio) : cierre - 1;
  return [apertura, ultimaHora];
}

function actualizarHorarioPedido(){
  const partes = Object.fromEntries(relojMerida.formatToParts(new Date(Date.now() + diferenciaRelojPedido))
    .map(({ type, value }) => [type, value]));
  const hoy = `${partes.year}-${partes.month}-${partes.day}`;
  const minutosLocal = Number(partes.hour) * 60 + Number(partes.minute);
  const tienda = obtenerTiendaCotizacion();
  const horario = tienda?.horario_pedidos;
  const domicilio = document.getElementById("tipo-entrega").value === "domicilio";
  const especial = carritoTienePedidoEspecial();
  const franjaHoy = franjaPedido(horario, hoy, domicilio);
  const disponibleAhora = franjaHoy && minutosLocal >= franjaHoy[0] && minutosLocal <= franjaHoy[1];
  const permitirInmediato = disponibleAhora && !especial;
  const modoAnterior = selectorFechaPedido.value;
  const horaAnterior = horaEntregaPedido.value;

  if(permitirInmediato && !opcionPedidoInmediato.parentNode){
    selectorFechaPedido.prepend(opcionPedidoInmediato);
  }
  if(!permitirInmediato) opcionPedidoInmediato.remove();
  selectorFechaPedido.value = permitirInmediato ? modoAnterior || "hoy" : "programado";

  const programado = selectorFechaPedido.value === "programado";
  camposHorarioPedido.classList.toggle("hidden", !programado);
  fechaEntregaPedido.required = programado;
  horaEntregaPedido.required = programado;
  estadoHorarioPedido.hidden = Boolean(disponibleAhora);
  estadoHorarioPedido.textContent = horario
    ? `La atención inmediata en ${tienda.nombre} está fuera de horario. Elige fecha y hora.`
    : "No pudimos consultar el horario de la sucursal. Recarga la tienda para volver a consultarlo.";

  const minima = new Date(`${hoy}T00:00:00Z`);
  if(especial) minima.setUTCDate(minima.getUTCDate() + 3);
  fechaEntregaPedido.min = minima.toISOString().slice(0, 10);
  cargarOpcionesHorario(horario, domicilio, hoy, minutosLocal, especial);
  if(cotizacionPedidoConfirmada && (modoAnterior !== selectorFechaPedido.value ||
    (programado && horaAnterior !== horaEntregaPedido.value))){
    ocultarResumenPedidoPorCambio();
  }
}

function cargarOpcionesHorario(horario, domicilio, hoy, minutosLocal, especial){
  const fecha = fechaEntregaPedido.value;
  const seleccionado = horaEntregaPedido.value;
  const franja = fecha && fecha >= fechaEntregaPedido.min ? franjaPedido(horario, fecha, domicilio) : null;
  const opciones = [];
  if(franja){
    const primeraHora = Math.max(franja[0], fecha === hoy ? minutosLocal + 1 : 0);
    for(let minutos = Math.ceil(primeraHora / 30) * 30; minutos <= franja[1]; minutos += 30){
      const horas = Math.floor(minutos / 60);
      const min = String(minutos % 60).padStart(2, "0");
      const valor = `${String(horas).padStart(2, "0")}:${min}`;
      opciones.push(new Option(`${horas % 12 || 12}:${min} ${horas < 12 ? "am" : "pm"}`, valor));
    }
  }
  const textoInicial = fecha ? "Selecciona la hora" : "Elige primero la fecha";
  horaEntregaPedido.replaceChildren(new Option(textoInicial, ""), ...opciones);
  if(opciones.some(opcion => opcion.value === seleccionado)) horaEntregaPedido.value = seleccionado;
  horaEntregaPedido.disabled = opciones.length === 0;
  ayudaHorarioPedido.textContent = fecha && !opciones.length
    ? "No hay horarios disponibles en esa fecha."
    : especial ? "Elige fecha y hora con al menos tres días de anticipación." : "Hora de Mérida.";
}

try{
  const comprobante = JSON.parse(sessionStorage.getItem(COMPROBANTE_PEDIDO_KEY) || "null");
  if(comprobante?.folio && /^\d{10,15}$/.test(comprobante.destino)){
    ultimoPedido = comprobante;
    btnUltimoPedido.hidden = false;
  }
}catch(_){}
btnUltimoPedido.addEventListener("click", mostrarComprobantePedido);

checkoutModal.addEventListener("input", () => {
  if(validacionPedidoEnProceso) datosEditadosDuranteRevision = true;
  limpiarEstadoRevisionPedido();
  if(cotizacionPedidoConfirmada) ocultarResumenPedidoPorCambio();
});

inicializarAccesoPersonalizado();

precargarClienteDesdeUrl();

cargarCarritoGuardado();

actualizarOpcionesPago();

cargarCatalogo();
