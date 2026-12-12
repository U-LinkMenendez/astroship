import { formatMxn, prepareQuote, type Quote, type QuoteProduct } from "@/data/ulink-commercial";
import { salesWhatsappLink, whatsappDraft } from "@/data/ulink-contact";

const dateFormat = new Intl.DateTimeFormat("es-MX", {
  timeZone: "America/Merida", day: "2-digit", month: "2-digit", year: "numeric",
});

export function installCommercialActions(root: HTMLElement, onView: (view?: "booking" | "quote") => void) {
  const view = root.querySelector<HTMLElement>("[data-commercial-view]")!;
  const booking = view.querySelector<HTMLElement>("[data-commercial-booking]")!;
  const booker = view.querySelector<HTMLIFrameElement>("[data-commercial-calendar]")!;
  const localLabel = view.querySelector<HTMLElement>("[data-local-booking]")!;
  const bookingLink = view.querySelector<HTMLAnchorElement>("[data-commercial-calendar-link]")!;
  const quote = view.querySelector<HTMLElement>("[data-commercial-quote]")!;
  const form = quote.querySelector<HTMLFormElement>("[data-commercial-form]")!;
  const service = form.querySelector<HTMLSelectElement>("[name='service']")!;
  const rooms = form.querySelector<HTMLElement>("[data-commercial-rooms]")!;
  const staff = form.querySelector<HTMLElement>("[data-commercial-staff]")!;
  const error = form.querySelector<HTMLElement>("[data-commercial-error]")!;
  const result = quote.querySelector<HTMLElement>("[data-commercial-result]")!;
  const date = result.querySelector<HTMLElement>("[data-commercial-date]")!;
  const title = result.querySelector<HTMLElement>("[data-commercial-title]")!;
  const product = result.querySelector<HTMLElement>("[data-commercial-service]")!;
  const scope = result.querySelector<HTMLElement>("[data-commercial-scope]")!;
  const prices = result.querySelector<HTMLElement>("[data-commercial-prices]")!;
  const includes = result.querySelector<HTMLElement>("[data-commercial-includes]")!;
  const caption = result.querySelector<HTMLElement>("[data-commercial-caption]")!;
  const source = result.querySelector<HTMLAnchorElement>("[data-commercial-source]")!;
  const share = result.querySelector<HTMLAnchorElement>("[data-commercial-share]")!;
  let active: "booking" | "quote" | undefined;
  let returnFocus: HTMLElement | undefined;

  function updateFields() {
    const enable = (area: HTMLElement, show: boolean) => {
      area.hidden = !show;
      area.querySelectorAll("input").forEach(input => { input.disabled = !show; });
    };
    enable(rooms, service.value === "quirofanos");
    enable(staff, service.value === "consultorios");
    error.hidden = true;
    result.hidden = true;
  }

  function show(kind: "booking" | "quote" | undefined) {
    active = kind;
    view.dataset.mode = kind ?? "";
    view.hidden = !kind;
    booking.hidden = kind !== "booking";
    bookingLink.hidden = booking.hidden;
    quote.hidden = kind !== "quote";
    onView(kind);
    if (kind) {
      view.scrollTop = 0;
      (kind === "booking" ? booking : quote).querySelector("h3")?.focus();
    } else if (returnFocus?.isConnected) {
      returnFocus.focus({ preventScroll: true });
    }
  }

  function open(kind: "booking" | "quote", productId?: QuoteProduct, from?: HTMLElement) {
    returnFocus = from;
    if (kind === "booking" && !booker.hasAttribute("src")) {
      booker.src = booker.dataset.bookingUrl!;
      localLabel.hidden = !["127.0.0.1", "localhost", "[::1]"].includes(location.hostname);
    }
    if (kind === "quote" && productId && productId !== service.value) {
      service.value = productId;
      updateFields();
    }
    show(kind);
  }

  function addPrice(label: string, cents: number, high = false) {
    const row = document.createElement("div");
    if (high) row.className = "commercial-total";
    const name = document.createElement("dt");
    const amount = document.createElement("dd");
    name.textContent = label;
    amount.textContent = formatMxn(cents);
    row.append(name, amount);
    prices.append(row);
  }

  function render(estimate: Quote) {
    date.textContent = dateFormat.format(new Date());
    title.textContent = estimate.kind === "review" ? "Solicitud de cotización"
      : estimate.kind === "estimate" ? "Precio de referencia" : "Cotización preliminar";
    product.textContent = estimate.item.label;
    scope.textContent = estimate.scopeInfo ?? "";
    scope.hidden = !estimate.scopeInfo;
    source.href = estimate.item.source;
    prices.replaceChildren();
    includes.replaceChildren();
    const items = estimate.kind === "review" ? [] : estimate.item.scope ?? [];
    for (const line of items) {
      const item = document.createElement("li");
      item.textContent = line;
      includes.append(item);
    }
    includes.hidden = items.length === 0;
    prices.hidden = estimate.kind === "review";
    let message = "Hola, me interesa " + estimate.item.label + ".";
    if (estimate.scopeInfo) message += " El alcance solicitado es de " + estimate.scopeInfo + ".";
    if (estimate.kind === "review") {
      caption.textContent = estimate.reason;
      message += " Me gustaría que el equipo me ayude a preparar una cotización.";
    } else {
      const label = estimate.frequency === "monthly" ? "Mensualidad sin IVA" : "Servicio sin IVA";
      addPrice(estimate.kind === "estimate" ? "Precio inicial sin IVA" : label, estimate.rate.net);
      if (estimate.setup) addPrice("Implementación por única vez sin IVA", estimate.setup.net);
      addPrice("IVA del primer pago (16%)", estimate.firstPayment.tax);
      const totalLabel = estimate.kind === "estimate" ? estimate.frequency === "monthly" ? "Mensualidad desde" : "Total desde"
        : estimate.setup ? "Total del primer mes" : estimate.frequency === "monthly" ? "Mensualidad con IVA" : "Total con IVA";
      addPrice(totalLabel, estimate.firstPayment.total, true);
      if (estimate.setup) addPrice("Siguientes meses con IVA", estimate.rate.total, true);
      caption.textContent = estimate.kind === "estimate"
        ? "El importe final depende del alcance que confirme el equipo de U Link."
        : "Importes en pesos mexicanos según las tarifas publicadas. El equipo de U Link confirma el alcance antes de contratar.";
      message += " La " + title.textContent.toLowerCase() + " muestra "
        + (estimate.kind === "estimate" ? "un precio desde " : "")
        + formatMxn(estimate.firstPayment.total) + " con IVA"
        + (estimate.frequency === "monthly" ? " para el primer mes" : "") + ".";
      if (estimate.setup) message += " Mensualidad posterior de " + formatMxn(estimate.rate.total) + " con IVA.";
      message += " ¿Podrían confirmar el alcance?";
    }
    share.href = whatsappDraft(salesWhatsappLink.href, message);
    result.hidden = false;
    result.scrollIntoView({ block: "nearest" });
  }

  view.querySelector("[data-commercial-back]")?.addEventListener("click", () => show(undefined));
  service.addEventListener("change", updateFields);
  form.addEventListener("input", () => { error.hidden = true; result.hidden = true; });
  form.addEventListener("submit", event => {
    event.preventDefault();
    const values = new FormData(form);
    const number = (name: string) => {
      const value = values.get(name);
      return typeof value === "string" && value.trim() ? Number(value) : undefined;
    };
    try {
      render(prepareQuote({ service: service.value as QuoteProduct, rooms: number("rooms"),
        doctors: number("doctors"), reception: number("reception"), custom: values.has("custom") }));
    } catch (problem) {
      result.hidden = true;
      error.textContent = problem instanceof Error ? problem.message : "Revisa los datos de la cotización.";
      error.hidden = false;
    }
  });
  result.querySelector("[data-commercial-print]")?.addEventListener("click", () => {
    if (result.hidden || active !== "quote") return;
    document.body.classList.add("ulink-print-quote");
    window.addEventListener("afterprint", () => document.body.classList.remove("ulink-print-quote"), { once: true });
    window.print();
  });

  return { open };
}
