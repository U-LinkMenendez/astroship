/* Tarjetas y estados compartidos por Master y Punto de venta. */
const PanelPande = (() => {
  const moneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
  const formatoFecha = new Intl.DateTimeFormat("es-MX", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Merida"
  });
  const formatoDia = new Intl.DateTimeFormat("es-MX", {
    year: "numeric", month: "2-digit", day: "2-digit", timeZone: "America/Merida"
  });
  const escape = valor => String(valor ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[c]);
  const normalizar = valor => String(valor || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  function fecha(valor){
    const marca = new Date(valor);
    return valor && Number.isFinite(marca.getTime()) ? formatoFecha.format(marca) : "";
  }

  function diaDeOperacion(){
    const partes = Object.fromEntries(formatoDia.formatToParts(new Date()).map(p => [p.type, p.value]));
    return `${partes.year}-${partes.month}-${partes.day}`;
  }

  function esDomicilio(pedido){
    const modo = normalizar(pedido.tipo_entrega);
    if(modo.includes("domicilio") || modo === "delivery") return true;
    if(modo.includes("recog") || modo === "pickup") return false;
    return Number(pedido.costo_envio_estimado) > 0 || Boolean(pedido.ubicacion_url || pedido.direccion_entrega);
  }

  function pago(pedido){
    const tipo = normalizar(pedido.metodo_pago);
    const estado = normalizar(pedido.estatus_pago).trim();
    const pagado = estado === "pagado";
    const traslado = esDomicilio(pedido);
    const esTransferencia = tipo.includes("transfer");
    if(esTransferencia){
      return {
        metodo: "Transferencia",
        estado: pagado ? "Pago autorizado" : "Karla debe autorizar",
        clase: pagado ? "approved" : "attention",
        requiereAutorizacion: !pagado
      };
    }
    if(tipo.includes("linea")){
      return { metodo: "Tarjeta en línea", estado: pagado ? "Pagado" : "Por confirmar", clase: pagado ? "approved" : "attention" };
    }
    if(tipo.includes("tarjeta") || tipo.includes("efectivo")){
      const metodo = tipo.includes("tarjeta") ? "Tarjeta en terminal" : "Efectivo";
      return { metodo, estado: pagado ? "Pagado" : traslado ? "Cobro al recibir" : "Cobro en tienda", clase: pagado ? "approved" : "" };
    }
    return { metodo: pedido.metodo_pago || "Por definir", estado: pedido.estatus_pago || "", clase: pagado ? "approved" : "" };
  }

  function ubicacion(valor){
    try{
      const url = new URL(valor);
      return ["https:", "http:"].includes(url.protocol) ? url.href : "";
    }catch(_){
      return "";
    }
  }

  function detallePedido(pedido, domicilio){
    const mapa = ubicacion(pedido.ubicacion_url);
    const costo = Number(pedido.costo_envio_estimado);
    const distancia = Number(pedido.distancia_envio_km);
    return `
      <details class="pedido-detalle">
        <summary>Ver detalle</summary>
        <div class="pedido-productos">${escape(pedido.productos || "Sin detalle de productos")}</div>
        ${domicilio ? `
          <div class="pedido-entrega">
            <div><strong>Recibe</strong> ${escape(pedido.nombre_receptor || pedido.nombre_cliente || "Por confirmar")}</div>
            <div><strong>Dirección</strong> ${escape(pedido.direccion_entrega || "Pendiente")}</div>
            ${distancia > 0 ? `<div><strong>Distancia</strong> ${distancia.toFixed(1)} km</div>` : ""}
            <div><strong>Envío</strong> ${costo > 0 ? moneda.format(costo) : "Sujeto a confirmación"}</div>
            ${mapa ? `<a href="${escape(mapa)}" target="_blank" rel="noopener noreferrer">Abrir ubicación en el mapa</a>` : ""}
          </div>` : ""}
        ${pedido.es_programado && pedido.fecha_entrega ? `
          <div class="pedido-meta">Programado para ${escape(pedido.fecha_entrega)} ${escape(pedido.hora_entrega)}</div>` : ""}
        ${pedido.motivo_anulacion ? `
          <div class="pedido-meta"><strong>Motivo de anulación</strong> ${escape(pedido.motivo_anulacion)}</div>` : ""}
      </details>`;
  }

  function tarjetaPedido(pedido, acciones, historial){
    const domicilio = esDomicilio(pedido);
    const pagoActual = pago(pedido);
    const estado = pedido.estatus_pedido || "Nuevo";
    const id = escape(pedido.id_pedido);
    const accionesPedido = historial ? [] : acciones(pedido, pagoActual);
    const claseEstado = normalizar(estado).replace(/\s/g, "-");
    const pagoEstado = claseEstado === "cancelado" && pagoActual.requiereAutorizacion
      ? "Pendiente al anular"
      : pagoActual.estado;
    return `
      <article class="pedido-card" data-folio="${id}">
        <div class="pedido-top">
          <span class="pedido-id">${id}${fecha(pedido.fecha_pedido) ? ` <span>· ${fecha(pedido.fecha_pedido)}</span>` : ""}</span>
          <span class="estatus-badge badge-${escape(claseEstado)}">${escape(estado)}</span>
        </div>
        <div class="pedido-top identidad-pedido">
          <div>
            <h3 class="pedido-cliente">${escape(pedido.nombre_cliente || "Cliente")}</h3>
            <div class="pedido-meta">${escape(pedido.nombre_tienda || pedido.sucursal || "")}</div>
          </div>
          <strong class="pedido-total">${moneda.format(Number(pedido.total) || 0)}</strong>
        </div>
        <div class="pedido-pago">
          <span class="metodo-pago">${escape(pagoActual.metodo)}</span>
          ${pagoEstado ? `<span class="pago-estado ${pagoActual.clase || ""}">${escape(pagoEstado)}</span>` : ""}
        </div>
        ${detallePedido(pedido, domicilio)}
        ${domicilio && !historial
          ? `<button type="button" class="btn-accion secondary pedido-reparto" data-reparto="${id}">Datos para el repartidor</button>`
          : ""}
        ${accionesPedido.length ? `<div class="pedido-actions">${accionesPedido.map(({ accion, etiqueta, secundaria }) => `
          <button type="button" class="btn-accion ${secundaria ? "secondary" : ""}" data-accion-pedido="${escape(accion)}" data-pedido-id="${id}">${escape(etiqueta)}</button>`
        ).join("")}</div>` : ""}
      </article>`;
  }

  function pedidosHTML(pedidos, acciones, historial = false){
    if(!pedidos.length) return `<div class="empty-state"><p>${historial ? "Sin pedidos en este período." : "No hay pedidos activos."}</p></div>`;
    const modalidades = [
      { titulo: "Recoger en tienda", clase: "pickup", pedidos: pedidos.filter(p => !esDomicilio(p)) },
      { titulo: "Envío a domicilio", clase: "delivery", pedidos: pedidos.filter(esDomicilio) }
    ];
    return `<div class="pedidos-board">${modalidades.map(modo => `
      <section class="pedido-lane ${modo.clase}" aria-label="${modo.titulo}">
        <div class="lane-heading"><h3>${modo.titulo}</h3><span class="lane-count">${modo.pedidos.length}</span></div>
        <div class="pedido-stack">${modo.pedidos.length
          ? modo.pedidos.map(pedido => tarjetaPedido(pedido, acciones, historial)).join("")
          : '<p class="lane-empty">Sin pedidos</p>'}</div>
      </section>`).join("")}</div>`;
  }

  const estadosAviso = [
    { estado: "PENDIENTE", titulo: "Pendientes de inventario", vacio: "Sin productos por reponer." },
    { estado: "LISTO", titulo: "Listos para contactar", vacio: "Sin avisos listos para enviar." },
    { estado: "ENVIADO", titulo: "Enviados", vacio: "Sin envíos registrados." }
  ];

  function avisoHTML(aviso){
    const telefono = String(aviso.whatsapp || "").replace(/\D/g, "");
    const mexicano = telefono.match(/^52(1?)(\d{10})$/);
    const alterno = mexicano ? (mexicano[1] ? "52" : "521") + mexicano[2] : "";
    const mensaje = encodeURIComponent(`Hola, ${aviso.nombre_cliente}. Ya volvió a estar disponible ${aviso.nombre_producto} en Pandé ${aviso.nombre_tienda}. Puedes solicitarlo aquí: https://pande.vinculo.lat/pande/. Sujeto a disponibilidad.`);
    return `
      <article class="aviso-card">
        <h4>${escape(aviso.nombre_producto)}</h4>
        <p><strong>${escape(aviso.nombre_cliente)}</strong> · ${escape(aviso.whatsapp)}</p>
        <p>${escape(aviso.nombre_tienda)} · ${fecha(aviso.fecha_solicitud)}</p>
        ${aviso.fecha_envio ? `<p>Enviado ${fecha(aviso.fecha_envio)} por ${escape(aviso.nombre_usuario_envio)}</p>` : ""}
        ${aviso.estado === "LISTO" ? `
          <div class="aviso-actions">
            ${telefono ? `<a href="https://wa.me/${telefono}?text=${mensaje}" target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a>` : ""}
            ${alterno ? `<a href="https://wa.me/${alterno}?text=${mensaje}" target="_blank" rel="noopener noreferrer">Probar ${mexicano[1] ? "+52" : "+52 1"}</a>` : ""}
            <button type="button" data-aviso-enviado="${escape(aviso.id_aviso)}">Marcar como enviado</button>
          </div>` : ""}
      </article>`;
  }

  function avisosHTML(avisos, filtro = "TODOS"){
    const secciones = estadosAviso.filter(({ estado }) =>
      filtro === "TODOS" || filtro === estado || (filtro === "ACTIVOS" && estado !== "ENVIADO"));
    return `<div class="avisos-board">${secciones.map(({ estado, titulo, vacio }) => {
      const grupo = avisos.filter(a => a.estado === estado);
      return `<section class="aviso-lane ${estado.toLowerCase()}" aria-label="${titulo}">
        <div class="lane-heading"><h3>${titulo}</h3><span class="lane-count">${grupo.length}</span></div>
        <div class="pedido-stack">${grupo.length
          ? grupo.map(avisoHTML).join("")
          : `<p class="lane-empty">${vacio}</p>`}</div>
      </section>`;
    }).join("")}</div>`;
  }

  function delta(valor){
    return valor > 0 ? `+${valor}` : String(valor);
  }

  const tiposConteo = { apertura: "Apertura", cierre: "Cierre", turno: "Cambio de turno", revision: "Revisión anterior", incidencia: "Diferencia reportada" };
  const motivos = { dano: "Merma por daño", caducidad: "Merma por caducidad", otro: "Otro motivo" };

  function normalizarMotivo(motivo){
    return motivo === "antiguedad" ? "caducidad" : motivo;
  }

  function opcionesMotivos(seleccionado, incluirMermas = true){
    const opciones = Object.entries(motivos).filter(([valor]) => incluirMermas || valor === "otro");
    return '<option value="">Selecciona un motivo</option>' + opciones.map(([valor, etiqueta]) =>
      `<option value="${valor}"${valor === normalizarMotivo(seleccionado) ? " selected" : ""}>${etiqueta}</option>`).join("");
  }

  function diferenciaHTML(item){
    const cantidad = item.cantidad ?? item.cantidad_observada;
    const motivo = motivos[normalizarMotivo(item.motivo)] || "";
    return `<li>
      <strong>${escape(item.nombre_producto)}</strong>
      <span>Esperado ${escape(item.cantidad_sistema)} · Conteo ${escape(cantidad)} · <strong class="conteo-delta">${delta(cantidad - item.cantidad_sistema)}</strong></span>
      ${motivo ? `<span>${motivo}${item.explicacion ? ` · ${escape(item.explicacion)}` : ""}</span>` : ""}
    </li>`;
  }

  function tarjetaConteo(registro, enAvisos = false){
    const detalle = registro.detalle || [];
    const incidencia = registro.tipo === "incidencia";
    const diferencias = incidencia ? [{ ...registro, ...registro.control }] : detalle.filter(p => p.cantidad_sistema != null && p.cantidad_sistema !== p.cantidad);
    const tipo = tiposConteo[registro.tipo] || "Conteo";
    const marca = fecha(registro.fecha_hora_confirmacion || registro.fecha_hora_revision || registro.fecha_hora_reporte);
    const cantidad = Number(registro.productos_capturados ?? registro.productos_verificados ?? 0);
    const control = registro.control || {};
    const referencia = control.referencia;
    const compara = detalle.some(p => p.cantidad_sistema != null);
    const cuerpo = detalle.length && !enAvisos ? `
      <details class="conteo-detalle">
        <summary>Ver cantidades</summary>
        <table class="conteo-tabla">
          <thead><tr><th scope="col">Producto</th>${compara ? '<th scope="col">Esperado</th>' : ""}<th scope="col">Conteo</th>${compara ? '<th scope="col">Diferencia</th>' : ""}</tr></thead>
          <tbody>${detalle.map(p => {
            const conReferencia = p.cantidad_sistema != null;
            const diferencia = conReferencia ? p.cantidad - p.cantidad_sistema : 0;
            return `<tr><th scope="row">${escape(p.nombre_producto)} <small>${escape(p.id_producto)}</small></th>
              ${compara ? `<td>${conReferencia ? escape(p.cantidad_sistema) : "Sin dato"}</td>` : ""}<td>${escape(p.cantidad)}</td>
              ${compara ? `<td${diferencia ? ' class="conteo-delta"' : ""}>${conReferencia ? delta(diferencia) : "—"}</td>` : ""}</tr>`;
          }).join("")}</tbody>
        </table>
      </details>` : "";
    const revisar = enAvisos ? `<button class="small-btn" type="button" data-revisar-conteo="${escape(registro.id_conteo || registro.id_incidencia)}">Marcar como revisado</button>` : "";
    return `<article class="activity-item conteo-registro">
      <div class="conteo-registro-cabecera"><strong>${tipo} · ${escape(registro.nombre_usuario || "Empleada")}</strong><time>${marca}</time></div>
      ${enAvisos ? `<p><strong>${escape(registro.nombre_tienda || registro.id_tienda)}</strong></p>` : ""}
      ${incidencia ? "" : `<p>${cantidad} ${cantidad === 1 ? "producto" : "productos"}${compara ? ` · ${diferencias.length} ${diferencias.length === 1 ? "diferencia" : "diferencias"}` : ""}</p>`}
      ${referencia ? `<p>Referencia · ${tiposConteo[referencia.tipo] || "Conteo"} de ${escape(referencia.nombre_usuario)} · ${fecha(referencia.hora)}</p>` : ""}
      ${control.falta_cierre ? '<p class="conteo-delta">Cierre pendiente del turno anterior</p>' : ""}
      ${diferencias.length ? `<ul class="conteo-diferencias">${diferencias.map(diferenciaHTML).join("")}</ul>` : ""}
      ${registro.observaciones ? `<p>${escape(registro.observaciones)}</p>` : ""}
      ${control.revision ? `<p>Revisado · ${escape(control.revision.nombre_usuario)} · ${fecha(control.revision.fecha_hora)}</p>` : ""}
      ${cuerpo}${revisar}
    </article>`;
  }

  function conteosHTML(estado){
    const movimientos = [
      estado?.apertura_hoy, ...(estado?.revisiones_hoy || []), ...(estado?.incidencias_hoy || [])
    ].filter(Boolean).map(item => ({
      hora: item.fecha_hora_confirmacion || item.fecha_hora_revision || item.fecha_hora_reporte,
      html: tarjetaConteo(item)
    }));
    if(!movimientos.length) return '<p class="lane-empty">Sin conteos para esta fecha.</p>';
    return movimientos.sort((a, b) => new Date(a.hora || 0) - new Date(b.hora || 0)).map(item => item.html).join("");
  }

  function diferenciasInventarioHTML(registros){
    return registros.map(registro => tarjetaConteo(registro, true)).join("");
  }

  function conectarReparto(lista){
    let pedidos = new Map();
    let folio = null;
    const dialogo = document.createElement("dialog");
    dialogo.className = "panel-dialog reparto-dialog";
    dialogo.setAttribute("aria-labelledby", "reparto-titulo");
    dialogo.innerHTML = `
      <div class="dialog-section">
        <div class="dialog-heading">
          <h2 id="reparto-titulo">Datos para el repartidor</h2>
          <button type="button" class="secondary-btn" data-cerrar-reparto>Cerrar</button>
        </div>
        <form class="form-card">
          <label for="reparto-referencia">Referencia de entrega (opcional)</label>
          <input id="reparto-referencia" name="referencia" maxlength="180" placeholder="Puerta, acceso o indicaciones">
          <label class="reparto-check"><input type="checkbox" name="incluirContacto"> Incluir teléfono de contacto</label>
          <div class="reparto-contacto" hidden>
            <label for="reparto-contacto-numero">Teléfono para esta entrega</label>
            <input id="reparto-contacto-numero" name="contacto" type="tel" maxlength="35">
          </div>
          <label class="reparto-check" data-reparto-cobro hidden><input type="checkbox" name="incluirCobro"> <span></span></label>
          <label for="reparto-texto">Mensaje de entrega</label>
          <textarea id="reparto-texto" name="mensaje" readonly rows="7"></textarea>
          <button type="button" class="primary-btn" data-copiar-reparto>Copiar mensaje</button>
          <p data-estado-reparto role="status"></p>
        </form>
      </div>`;
    document.body.append(dialogo);
    const formulario = dialogo.querySelector("form");
    const campos = formulario.elements;
    const cobro = dialogo.querySelector("[data-reparto-cobro]");
    const contacto = dialogo.querySelector(".reparto-contacto");
    const estado = dialogo.querySelector("[data-estado-reparto]");

    function actualizarMensaje(){
      const pedido = pedidos.get(folio);
      if(!pedido) return;
      const pagado = normalizar(pedido.estatus_pago).trim() === "pagado";
      const saldo = Number(pedido.total) - (Number(pedido.anticipo_pagado) || 0);
      const permiteCobro = !pagado && saldo > 0 && normalizar(pedido.metodo_pago).includes("efectivo");
      cobro.hidden = !permiteCobro;
      campos.incluirCobro.disabled = !permiteCobro;
      cobro.querySelector("span").textContent = permiteCobro ? `Indicar cobro en efectivo de ${moneda.format(saldo)}` : "";
      contacto.hidden = !campos.incluirContacto.checked;
      const telefono = contacto.hidden ? "" : campos.contacto.value.trim();
      const referencia = campos.referencia.value.trim();
      const mapa = ubicacion(pedido.ubicacion_url);
      const horario = [pedido.fecha_entrega, pedido.hora_entrega].filter(Boolean).join(" ");
      campos.mensaje.value = [
        `Entrega Pandé · ${pedido.id_pedido}`,
        `Recoger en · ${pedido.nombre_tienda_salida_interna || pedido.nombre_tienda || pedido.sucursal}`,
        `Recibe · ${pedido.nombre_receptor || pedido.nombre_cliente || "Por confirmar"}`,
        `Dirección · ${pedido.direccion_entrega || "Confirma con la sucursal"}`,
        mapa && `Mapa · ${mapa}`,
        `Horario · ${horario || "Coordinar salida con la sucursal"}`,
        telefono && `Contacto · ${telefono}`,
        referencia && `Referencia · ${referencia}`,
        permiteCobro && campos.incluirCobro.checked
          ? `Cobrar en efectivo · ${moneda.format(saldo)}`
          : pagado ? "Pedido pagado · Sin cobro al entregar" : "Cobro · Coordinar con la sucursal"
      ].filter(Boolean).join("\n");
    }

    lista.addEventListener("click", evento => {
      const boton = evento.target.closest("[data-reparto]");
      if(!boton) return;
      const pedido = pedidos.get(boton.dataset.reparto);
      if(!pedido) return;
      folio = boton.dataset.reparto;
      formulario.reset();
      estado.textContent = "";
      campos.contacto.value = pedido.telefono_contacto || "";
      actualizarMensaje();
      if(!dialogo.open) dialogo.showModal();
    });
    dialogo.querySelector("[data-cerrar-reparto]").addEventListener("click", () => dialogo.close());
    dialogo.addEventListener("close", () => {
      folio = null;
      formulario.reset();
      campos.mensaje.value = "";
      estado.textContent = "";
    });
    formulario.addEventListener("submit", evento => evento.preventDefault());
    formulario.addEventListener("input", () => {
      actualizarMensaje();
      estado.textContent = "";
    });
    dialogo.querySelector("[data-copiar-reparto]").addEventListener("click", async () => {
      actualizarMensaje();
      if(!pedidos.has(folio)) return;
      try{
        await navigator.clipboard.writeText(campos.mensaje.value);
        estado.textContent = "Mensaje copiado. Pégalo en el chat del repartidor.";
      }catch(_){
        campos.mensaje.focus();
        campos.mensaje.select();
        estado.textContent = "Texto seleccionado. Usa Copiar y pégalo en el chat del repartidor.";
      }
    });

    return visibles => {
      pedidos = new Map(visibles.filter(esDomicilio).map(pedido => [String(pedido.id_pedido), pedido]));
      if(dialogo.open){
        if(pedidos.has(folio)) actualizarMensaje();
        else dialogo.close();
      }
    };
  }

  return { pedidosHTML, tarjetaPedido, avisosHTML, conteosHTML, diferenciasInventarioHTML, opcionesMotivos, delta, diaDeOperacion, conectarReparto };
})();
