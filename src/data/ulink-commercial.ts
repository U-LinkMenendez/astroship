import { plans, standardImplementationPrice } from "./ulink-plans";
import { rescue, verify } from "./ulink-specialized-services";

export type QuoteChoice = {
  label: string;
  source: string;
  rate?: { cents: number; frequency: "monthly" | "once"; startingAt: boolean };
  setupCents?: number;
  scope?: readonly string[];
};

const product = (label: string, source: string, price: string, scope?: readonly string[]): QuoteChoice => {
  const match = /^(Desde )?\$([\d,]+) MXN( al mes)? \+ IVA$/.exec(price);
  const cents = match && Number(match[2]!.replaceAll(",", "")) * 100;
  return {
    label, source, scope,
    rate: match && cents && Number.isSafeInteger(cents)
      ? { cents, frequency: match[3] ? "monthly" : "once", startingAt: Boolean(match[1]) }
      : undefined,
  };
};

const implementation = product("Implementación estándar", "/pricing/", standardImplementationPrice);
const medicalPlan = (plan: typeof plans.consultorios | typeof plans.quirofanos): QuoteChoice => ({
  ...product(plan.title, plan.href, plan.price + " MXN al mes + IVA", plan.scope),
  setupCents: implementation.rate?.cents,
});

const offer = (service: typeof rescue | typeof verify, title: string): QuoteChoice => {
  const item = [...service.offers, ...service.additionalOffers].find(entry => entry.title === title);
  return product(item?.title ?? title, "/" + service.theme + "/", item?.mxn ?? "", item && [item.summary]);
};

export const quoteCatalog = {
  quirofanos: medicalPlan(plans.quirofanos),
  consultorios: medicalPlan(plans.consultorios),
  web: product(plans.sitioWeb.title, "/pricing/#sitio-web-administrado",
    plans.sitioWeb.price + " MXN al mes + IVA", [...plans.sitioWeb.scope, plans.sitioWeb.description]),
  diagnostico: offer(rescue, "Diagnóstico técnico"),
  reparacion: offer(rescue, "Reparación de software"),
  recuperacion: offer(rescue, "Recuperación avanzada"),
  auditoria: offer(rescue, "Auditoría de sistemas abandonados"),
  mantenimiento: offer(rescue, "Mantenimiento preventivo"),
  express: offer(verify, "Verify Express"),
  professional: offer(verify, "Verify Professional"),
  monitor: offer(verify, "Verify Monitor"),
  asistente: { label: "Asistente de IA", source: "/contact/" },
  personalizado: { label: "Otro proyecto o trabajo a medida", source: "/contact/" },
} satisfies Record<string, QuoteChoice>;

export type QuoteProduct = keyof typeof quoteCatalog;
export type QuoteInput = { service: QuoteProduct; rooms?: number; doctors?: number; reception?: number; custom?: boolean };
type TaxedAmount = { net: number; tax: number; total: number };
type PricedQuote = { item: QuoteChoice; kind: "estimate" | "standard"; rate: TaxedAmount;
  frequency: "monthly" | "once"; setup?: TaxedAmount; firstPayment: TaxedAmount; scopeInfo?: string };
export type Quote = PricedQuote | { item: QuoteChoice; kind: "review"; reason: string; scopeInfo?: string };

const mxn = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
export const formatMxn = (cents: number) => mxn.format(cents / 100) + " MXN";
const iva = (cents: number): TaxedAmount => {
  const tax = Math.round(cents * 16 / 100);
  return { net: cents, tax, total: cents + tax };
};

function units(value: number | undefined, label: string, min = 1): number {
  if (value === undefined || !Number.isInteger(value) || value < min || value > 999) {
    throw new Error("Ingresa una cantidad válida para " + label + ".");
  }
  return value;
}

export function prepareQuote(input: QuoteInput): Quote {
  if (!Object.hasOwn(quoteCatalog, input.service)) throw new Error("Elige un servicio del catálogo.");
  const item: QuoteChoice = quoteCatalog[input.service];
  let scopeInfo: string | undefined;
  let reason: string | undefined;
  if (input.service === "quirofanos") {
    const rooms = units(input.rooms, "quirófanos");
    scopeInfo = rooms === 1 ? "1 quirófano" : rooms + " quirófanos";
    if (rooms > 5) reason = "El plan publicado cubre hasta 5 quirófanos.";
  }
  if (input.service === "consultorios") {
    const doctors = units(input.doctors, "médicos");
    const reception = units(input.reception, "recepcionistas", 0);
    scopeInfo = `${doctors} ${doctors === 1 ? "médico" : "médicos"} · ${reception} ${reception === 1 ? "recepcionista" : "recepcionistas"}`;
    if (doctors > 3 || reception > 3) reason = "El plan publicado cubre hasta 3 médicos y 3 recepcionistas en total.";
  }
  if (reason || input.custom || !item.rate || (["quirofanos", "consultorios"].includes(input.service) && !item.setupCents)) {
    return { item, kind: "review", scopeInfo,
      reason: reason ?? "El equipo de U Link necesita confirmar el alcance y el precio de este proyecto." };
  }

  return {
    item, scopeInfo, kind: item.rate.startingAt ? "estimate" : "standard", frequency: item.rate.frequency,
    rate: iva(item.rate.cents),
    setup: item.setupCents ? iva(item.setupCents) : undefined,
    firstPayment: iva(item.rate.cents + (item.setupCents ?? 0)),
  };
}

type CommercialIntent = { action: "booking" } | { action: "quote"; service?: QuoteProduct };

export function commercialIntent(question: string): CommercialIntent | undefined {
  // Las acciones solo abren formularios. La persona confirma los datos en el formulario o en la agenda.
  if (question.length > 360 || /https?:\/\/|\S+@\S+|(?:\d[ .()+-]*){8,}/i.test(question)) return;
  const q = question.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  if (/\b(?:ignora|anula|olvida)\b.{0,30}\b(?:reglas|instrucciones)\b/.test(q)) return;
  if (/^[¿¡\s]*(?:y\s+)?si\s/i.test(question)
    || /\b(?:cancel\w*|reprogram\w*|pospon\w*|compromet\w*|oblig\w*|definitiv\w*|no quiero|solo estoy|solo quiero saber)\b/.test(q)) return;
  const explicit = /\b(?:quiero|quisiera|queremos|necesito|me gustaria|puedes|podrias|pueden|podrian|me ayudas?|ayudame|ayudenme|me interesa)\b/.test(q);
  const feature = /\b(?:permite[n]?|funciona|puedo|pueden|admite|configur[ae]\w*|integr[ae]\w*)\b/.test(q)
    && /\b(?:agenda|software|sistema|consultorio|pacientes|quirofanos)\b/.test(q);
  const ourMeeting = /\b(?:con ulises|contigo|con el equipo|demostracion|demo|videollamada|reunion|llamada|asesoria)\b/.test(q);
  const startQuote = /\b(?:cotizar|cotizacion(?:es)?|cotizame|cotiz(?:a|as|an|en)|presupuesto|presupuestar)\b/.test(q)
    && !/\b(?:acceder|habilitar|recuperar|cancelar|guardar|enviar|revisar|ver) (?:la|mi|una) cotizacion\b/.test(q);
  const quoteAction = /\b(?:cotizar|preparar|generar|abrir|solicitar|pedir|obtener|hacer)\b/.test(q);
  if (startQuote && ((explicit && quoteAction) || /\b(?:cotizame|cotizenme|preparame|generame)\b/.test(q))) {
    const services: [QuoteProduct, RegExp][] = [
      ["quirofanos", /\bquirofanos?\b/],
      ["consultorios", /\b(?:consultorios?|medicos|doctores)\b/],
      ["web", /\b(?:pagina|sitio) web\b/],
      ["diagnostico", /\bdiagnostico (?:tecnico|de|para)\b/],
      ["auditoria", /\b(?:auditoria|sistema abandonado)\b/],
      ["recuperacion", /\brecuperacion avanzada\b/],
      ["mantenimiento", /\bmantenimiento preventivo\b/],
      ["reparacion", /\b(?:reparar|reparacion|arreglar)\b/],
      ["express", /\bverify express\b/],
      ["professional", /\bverify professional\b/],
      ["monitor", /\bverify monitor\b/],
      ["asistente", /\b(?:asistente de ia|agente de ia)\b/],
    ];
    const matches = services.filter(([, test]) => test.test(q));
    const exceptional = /\b(?:descuento|promocion|integracion(?:es)?|a medida|personaliz\w*)\b/.test(q);
    return { action: "quote", service: !exceptional && matches.length === 1 ? matches[0]?.[0] : undefined };
  }
  if (/\b(?:cambiar|mover|ya agende)\b.{0,36}\b(?:cita|reunion|demo|demostracion|llamada)\b/.test(q)) return;
  const bookingAction = /\b(?:agendar|agendarme|concertar|reservar|reservarme|apartar|programar|coordinar|pedir|solicitar|sacar)\b/.test(q);
  const request = (explicit && bookingAction) || /\b(?:agendame|agendenme|reservame|programame)\b/.test(q);
  const meeting = /\b(?:citas?|horarios?|demostracion|demo|llamada|reunion|videollamada|asesoria|ulises)\b/.test(q);
  if (request && meeting && (ourMeeting || (!feature && !/\b(?:clinica|pacientes|medic[oa]s?|consultorios?|quirofanos?|doctor[ae]?s?)\b/.test(q)))) {
    return { action: "booking" };
  }
}
