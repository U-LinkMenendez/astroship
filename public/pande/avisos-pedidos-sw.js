const alcance = new URL(self.registration.scope).pathname;
const esMaster = alcance === "/pande/master";
const icono = esMaster ? "icono-master.png" : "icono-empleadas.png";
const esFolio = valor => typeof valor === "string" && /^P-\d{8}-\d{5}$/.test(valor);

self.addEventListener("install", evento => evento.waitUntil(self.skipWaiting()));
self.addEventListener("activate", evento => evento.waitUntil(self.clients.claim()));

self.addEventListener("push", evento => {
  if (!evento.data) return;
  const datos = evento.data.json();
  const folio = esFolio(datos.folio) ? datos.folio : "";
  const prueba = datos.prueba === true;
  if (!folio && !prueba) return;
  const sucursal = String(datos.sucursal || "Pandé").slice(0, 70);
  evento.waitUntil(self.registration.showNotification(
    prueba ? "Pandé · Aviso de prueba" : "Nuevo pedido de Pandé", {
      body: folio ? `${sucursal} · ${folio}` : sucursal,
      icon: `/pande/vitrina/${icono}`,
      tag: prueba ? "pande-aviso-prueba" : `pande-${folio}`,
      renotify: false,
      data: { folio }
    }
  ));
});

self.addEventListener("notificationclick", evento => {
  evento.notification.close();
  const folio = evento.notification.data?.folio;
  const destino = new URL(alcance, self.location.origin);
  if (esFolio(folio)) destino.searchParams.set("pedido", folio);
  evento.waitUntil((async () => {
    const abiertos = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const panel = abiertos.find(cliente => {
      const url = new URL(cliente.url);
      return url.origin === destino.origin && url.pathname.replace(/(?:\.html|\/)$/, "") === alcance;
    });
    if (!panel) return self.clients.openWindow(destino.href);
    if (esFolio(folio)) panel.postMessage({ tipo: "pande-pedido", folio });
    try {
      await panel.focus();
    } catch (_) {
      // El folio ya se envió a la ventana abierta si el navegador impide enfocarla.
    }
  })());
});
