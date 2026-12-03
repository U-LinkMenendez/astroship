const PandeAvisosPedidos = (() => {
  const esFolio = valor => typeof valor === "string" && /^P-\d{8}-\d{5}$/.test(valor);
  const rutaWorker = "/pande/avisos-pedidos-sw.js";

  function conectar({ panel, api, token }) {
    const barra = document.getElementById("avisos-pedidos");
    const aviso = barra.querySelector("[role='status']");
    const boton = barra.querySelector("[data-activar]");
    const prueba = barra.querySelector("[data-probar]");
    const dialogo = document.getElementById("aviso-pedido-dialog");
    const detalle = dialogo.querySelector("[data-pedido]");
    const alcance = new URL(`/pande/${panel}`, location.origin).href;
    const compatible = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    let siguienteFolio = new URLSearchParams(location.search).get("pedido");
    let suscripcion = null;
    let clavePublica = "";
    let activo = false;
    let ocupado = false;
    let revision = 0;
    let revisionFolio = 0;

    async function consultar(operacion, datos = {}) {
      const respuesta = await fetch(api, {
        method: "POST",
        body: JSON.stringify({ action: "avisosPedidos", panel, token: token(), operacion, ...datos })
      });
      const data = await respuesta.json();
      if (!respuesta.ok || !data.ok) throw new Error(data.error || "No se pudieron consultar los avisos");
      return data;
    }

    function pintar(mensaje) {
      boton.disabled = ocupado || !compatible || !clavePublica || Notification.permission === "denied";
      boton.hidden = !compatible;
      boton.textContent = activo ? "Desactivar avisos" : "Activar avisos";
      prueba.hidden = !activo;
      prueba.disabled = ocupado;
      aviso.textContent = mensaje || (activo ? "Avisos activos en este dispositivo" : "Avisos de pedidos");
    }

    async function registro(instalar = false) {
      if (instalar) {
        await navigator.serviceWorker.register(rutaWorker, {
          scope: alcance,
          updateViaCache: "none"
        });
        return navigator.serviceWorker.ready;
      }
      return (await navigator.serviceWorker.getRegistrations()).find(r => r.scope === alcance);
    }

    async function leerEstado() {
      const actual = await registro();
      const local = actual ? await actual.pushManager.getSubscription() : null;
      const estado = await consultar("estado", { endpoint: local?.endpoint });
      return { local, ...estado };
    }

    async function abrirPedido(folio) {
      if (!esFolio(folio)) return;
      siguienteFolio = folio;
      if (!token()) return;
      const lectura = ++revisionFolio;
      if (dialogo.open) dialogo.close();
      detalle.textContent = "Cargando pedido…";
      dialogo.showModal();
      try {
        const { pedido } = await consultar("pedido", { folio });
        if (lectura !== revisionFolio) return;
        detalle.innerHTML = PanelPande.tarjetaPedido(pedido, null, true);
        const desglose = detalle.querySelector("details");
        if (desglose) desglose.open = true;
        siguienteFolio = "";
      } catch (error) {
        if (lectura === revisionFolio) detalle.textContent = error.message;
      } finally {
        if (lectura === revisionFolio) {
          const url = new URL(location.href);
          if (url.searchParams.get("pedido") === folio) {
            url.searchParams.delete("pedido");
            history.replaceState(null, "", url);
          }
        }
      }
    }

    async function entrar() {
      const entrada = ++revision;
      barra.hidden = false;
      if (esFolio(siguienteFolio)) void abrirPedido(siguienteFolio);
      if (!compatible) {
        pintar("En iPhone, abre el panel desde su icono en la pantalla de inicio para activar los avisos.");
        return;
      }
      ocupado = true;
      pintar("Comprobando los avisos de pedidos…");
      let mensaje = "";
      try {
        const estado = await leerEstado();
        if (entrada !== revision) return;
        clavePublica = estado.clavePublica;
        suscripcion = estado.local;
        activo = estado.activo && Notification.permission === "granted";
        if (Notification.permission === "denied") mensaje = "Permite las notificaciones de Pandé en los ajustes del navegador y vuelve a abrir el panel.";
      } catch (error) {
        if (entrada === revision) mensaje = error.message;
      } finally {
        if (entrada === revision) {
          ocupado = false;
          pintar(mensaje);
        }
      }
    }

    boton.addEventListener("click", async () => {
      if (ocupado) return;
      const entrada = revision;
      ocupado = true;
      let mensaje = "";
      pintar(activo ? "Desactivando avisos…" : "Activando avisos…");
      try {
        if (activo) {
          await consultar("desactivar", { endpoint: suscripcion.endpoint });
          activo = false;
          await suscripcion.unsubscribe();
          suscripcion = null;
        } else {
          if (await Notification.requestPermission() !== "granted") {
            mensaje = "Permite las notificaciones de Pandé en el navegador para recibir los avisos.";
            return;
          }
          const servicio = await registro(true);
          if (entrada !== revision || !token()) return;
          let dispositivo = await servicio.pushManager.getSubscription();
          if (!dispositivo) {
            const clave = clavePublica.replace(/-/g, "+").replace(/_/g, "/");
            const bytes = Uint8Array.from(atob(clave.padEnd(Math.ceil(clave.length / 4) * 4, "=")), c => c.charCodeAt(0));
            dispositivo = await servicio.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
          }
          if (entrada !== revision || !token()) return;
          await consultar("activar", { suscripcion: dispositivo.toJSON() });
          if (entrada !== revision) return;
          suscripcion = dispositivo;
          activo = true;
        }
      } catch (error) {
        if (entrada === revision) mensaje = error.message;
      } finally {
        if (entrada === revision) {
          ocupado = false;
          pintar(mensaje);
        }
      }
    });

    prueba.addEventListener("click", async () => {
      if (!activo || ocupado) return;
      const entrada = revision;
      ocupado = true;
      pintar("Enviando un aviso de prueba…");
      let mensaje;
      try {
        await consultar("prueba", { endpoint: suscripcion.endpoint });
        mensaje = "Aviso de prueba enviado a este dispositivo";
      } catch (error) {
        mensaje = error.message;
      } finally {
        if (entrada === revision) {
          ocupado = false;
          pintar(mensaje);
        }
      }
    });

    if (compatible) {
      navigator.serviceWorker.addEventListener("message", evento => {
        if (evento.source?.scriptURL === new URL(rutaWorker, location.origin).href &&
            evento.data?.tipo === "pande-pedido") void abrirPedido(evento.data.folio);
      });
    }

    function salir() {
      revision++;
      revisionFolio++;
      if (dialogo.open) dialogo.close();
      detalle.replaceChildren();
      barra.hidden = true;
      siguienteFolio = "";
      clavePublica = "";
      suscripcion = null;
      activo = false;
      ocupado = false;
    }

    return { entrar, salir };
  }

  return { conectar };
})();
