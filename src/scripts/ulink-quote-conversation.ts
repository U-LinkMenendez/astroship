import { allowsCommercialAction, commercialWords, quoteCatalog, quoteDraft, type QuoteInput, type QuoteProduct } from "@/data/ulink-commercial";

const serviceTerms: [QuoteProduct, RegExp][] = [
  ["quirofanos", /\b(?:quirofanos?|agenda quirurgica|salas? de (?:cirugias?|operaciones))\b/],
  ["consultorios", /\b(?:consultorios?|agenda medica|software medico|citas (?:medicas|para pacientes))\b/],
  ["web", /\b(?:(?:pagina|sitio) web|web administrad[ao])\b/],
  ["diagnostico", /\bdiagnostic[oa]s?\b/],
  ["reparacion", /\b(?:reparacion de software|reparar (?:una? )?(?:automatizacion|software|aplicacion))\b/],
  ["recuperacion", /\brecuperacion avanzada\b/],
  ["auditoria", /\b(?:auditoria|sistema abandonado)\b/],
  ["mantenimiento", /\bmantenimiento preventivo\b/],
  ["express", /\bverify express\b/],
  ["professional", /\bverify professional\b/],
  ["monitor", /\bverify monitor\b/],
  ["asistente", /\b(?:asistente virtual|asistente de ia|asistente ia|agente de ia|chatbot(?:s)?)\b/],
  ["personalizado", /\b(?:proyecto|desarrollo|software) a medida\b/],
];

const scopeFields = {
  rooms: { label: "¿Cuántos quirófanos quieres coordinar?", units: "quirofanos?|salas?(?: de (?:cirugias?|operaciones))?", min: 1 },
  doctors: { label: "¿Cuántos médicos usarían el sistema?", units: "medic[oa]s?|doctor(?:a|es|as)?", min: 1 },
  reception: { label: "¿Cuántas personas lo usarían en recepción? Puedes indicar cero.",
    units: "recepcionistas?|personas? (?:de|en|para) recepcion", min: 0 },
} as const;
type ScopeField = keyof typeof scopeFields;
type QuoteStep = ScopeField | "service" | "confirm";
type QuoteReply = { text: string; draft?: true };

const numberWords: Record<string, number> = {
  cero: 0, ninguna: 0, ninguno: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5,
  seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14,
  quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20,
};
const amount = `(\\d+|${Object.keys(numberWords).join("|")})`;
const scopeCount = new RegExp(`^(?:(?:somos|son|serian|tenemos|habria|solo) )?${amount}(?: (?:en total|por ahora|gracias))?$`);

function namedServices(words: string) {
  const services = serviceTerms.filter(([, term]) => term.test(words)).map(([service]) => service);
  return services.length > 1 ? services.filter(service => service !== "personalizado") : services;
}

function countIn(question: string, field: ScopeField) {
  const normalized = question.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const labeled = new RegExp(`\\b${amount}\\b(?:\\s*([-–—.,/]|o|a|y)\\s*${amount}\\b)?\\s+(?:${scopeFields[field].units})\\b`, "g");
  const matches = [...normalized.matchAll(labeled)];
  if (!matches.length) return undefined;
  const counts = matches.map(match => match[2] ? NaN : numberWords[match[1]!] ?? Number(match[1]));
  const count = counts[0]!;
  return validCount(count, field) && counts.every(value => value === count) ? count : null;
}

function validCount(count: number, field: ScopeField) {
  return Number.isInteger(count) && count >= scopeFields[field].min && count <= 999;
}

function requestsQuote(words: string, mayReferenceDraft: boolean) {
  if (/\b(?:no (?:quiero|necesito)|(?:quiero|quisiera) (?:saber|entender|conocer)|solo estoy|cancel\w*|compromet\w*|oblig\w*|pdf|descargar|imprimir|enviar por correo)\b/.test(words)
    || /^(?:y )?si (?:pido|solicito|hago|cotizo)\b/.test(words)) return false;
  const quote = /\b(?:cotizacion(?:es)?|presupuesto|cotizar(?:me|nos)?)\b/.test(words)
    || (mayReferenceDraft && /\bborrador\b/.test(words));
  return /\b(?:cotizame|cotizenme|me cotizas|nos cotizan)\b/.test(words)
    || (quote && /\b(?:quiero|quisiera|queremos|necesito|me gustaria|dame|hazme|haz|preparame|prepara|generame|genera|me (?:puedes|podrias|haces|das|ayudas)|(?:puede[ns]?|podria[ns]?) (?:cotizar(?:me|nos)?|preparar(?:me|nos)?|hacer(?:me|nos)?))\b/.test(words));
}

export function createQuoteConversation() {
  let scope: QuoteInput | undefined;
  let discussed: QuoteProduct | undefined;
  let step: QuoteStep | undefined;
  let offered = false;

  function remember(question: string, service: QuoteProduct) {
    if (scope?.service !== service) scope = { service };
    const fields: ScopeField[] = service === "quirofanos" ? ["rooms"] : service === "consultorios" ? ["doctors", "reception"] : [];
    for (const field of fields) {
      const count = countIn(question, field);
      if (count !== undefined) scope[field] = count ?? undefined;
    }
    const words = commercialWords(question);
    if (/\b(?:con (?:una )?integracion|integracion (?:con|a)|integrar(?:lo|la)? con|a medida|descuento|promocion|personaliz\w*)\b/.test(words)) {
      scope.custom = true;
    } else if (/\bsin (?:una )?integracion(?:es)?\b/.test(words)) {
      scope.custom = false;
    }
    return scope;
  }

  function offer(current: QuoteInput, introduction = ""): QuoteReply {
    offered = true;
    step = "confirm";
    return { text: introduction + "¿Te gustaría que te deje aquí un borrador de cotización de " + quoteCatalog[current.service].label + "?" };
  }

  function continueDraft(current: QuoteInput): QuoteReply {
    step = current.service === "quirofanos" && current.rooms === undefined ? "rooms"
      : current.service === "consultorios" && current.doctors === undefined ? "doctors"
      : current.service === "consultorios" && current.reception === undefined ? "reception" : undefined;
    if (step) return { text: scopeFields[step].label };
    return { text: quoteDraft(current), draft: true };
  }

  function reply(question: string): QuoteReply | undefined {
    if (!allowsCommercialAction(question)) {
      step = undefined;
      return;
    }
    const words = commercialWords(question);
    const services = namedServices(words);
    const named = services[0];
    const requested = requestsQuote(words, Boolean(scope || step));
    const waitingFor = step;
    step = undefined;

    if (scope && /\b(?:borrador|cotizacion)\b/.test(words) && /\b(?:pdf|descarg\w*|imprim\w*|correo|adjunt\w*|enviar|mandar)\b/.test(words)) {
      step = waitingFor;
      return { text: "El borrador se muestra como texto en este chat. Puedes copiarlo desde aquí." };
    }
    if (waitingFor && /^(?:(?:no|por ahora no|ahora no|aun no|todavia no)(?: gracias| por ahora| por el momento| todavia){0,2}|(?:no quiero|no necesito) (?:un |el |la |una )?(?:borrador|cotizacion)|mejor despues|prefiero esperar)$/.test(words)) {
      return { text: "De acuerdo. Podemos seguir con tus preguntas." };
    }
    if (waitingFor === "confirm" && scope && services.length <= 1 && (!named || named === scope.service)
      && !/\b(?:no quiero|no necesito|aun no|todavia no|espera|mejor no|mas adelante)\b/.test(words)
      && (requested || /^(?:si|claro|va|dale|de acuerdo|por favor|adelante|si quiero)(?: claro| por favor| gracias| adelante| preparalo| hazlo| me interesa| quiero el borrador| para .+){0,2}$/.test(words))) {
      return continueDraft(remember(question, scope.service));
    }
    if (waitingFor === "service" && services.length === 1 && !question.includes("?") && !question.includes("¿")) {
      return offer(remember(question, named!));
    }
    if (waitingFor && Object.hasOwn(scopeFields, waitingFor) && scope && services.length <= 1 && (!named || named === scope.service)) {
      const field = waitingFor as ScopeField;
      const labeled = countIn(question, field);
      const bare = scopeCount.exec(words)?.[1];
      const count = labeled === undefined && bare ? (numberWords[bare] ?? Number(bare)) : labeled;
      if (count != null && validCount(count, field)) {
        const current = remember(question, scope.service);
        current[field] = count;
        return continueDraft(current);
      }
      if (count !== undefined || /^(?:no se|no estoy segur[oa]|aproximadamente|\d)/.test(words)) {
        step = field;
        return { text: "Con una cantidad aproximada puedo orientarte. " + scopeFields[field].label };
      }
    }
    if (!requested) return;
    const service = services.length <= 1 ? named ?? scope?.service : undefined;
    if (!service) {
      scope = undefined;
      step = "service";
      return { text: "Claro. ¿Para qué servicio te gustaría el borrador?" };
    }
    return offer(remember(question, service), discussed === service ? "" : "Puedo orientarte sobre ese servicio. ");
  }

  function afterAnswer(question: string, topic?: string): QuoteReply | undefined {
    if (!allowsCommercialAction(question)) return;
    const words = commercialWords(question);
    const services = namedServices(words);
    const topicServices = topic ? namedServices(commercialWords(topic)) : [];
    if (services.length > 1 || topicServices.length > 1) {
      scope = undefined;
      discussed = undefined;
      return;
    }
    const recognized = services[0] ?? topicServices[0];
    const current = recognized ?? scope?.service;
    if (!current) return;
    const wasDiscussed = discussed === current;
    if (recognized) discussed = recognized;
    const updated = remember(question, current);
    const interestInService = services.length === 1 && /\b(?:me|nos) interesa[n]?\b/.test(words)
      && !/\binteresa[n]? (?:saber|conocer|entender|como|si|cual|el precio)\b/.test(words);
    const intent = interestInService
      || /^(?:(?:si )?(?:me interesa|nos interesa)(?: el plan| esta opcion| ese servicio)?|suena bien|me sirve)$/.test(words)
      || /\b(?:quiero|queremos|me gustaria|nos gustaria) contratar\b|\bcuanto (?:me|nos) (?:costaria|saldria)\b/.test(words);
    const separateRequest = /\b(?:no (?:quiero|queremos|me interesa|nos interesa)|solo|si contrato|cancel\w*|compromet\w*|hablar con|me (?:llamen|escriban|contacten)|contactame|whatsapp|correo)\b/.test(words);
    if (!offered && wasDiscussed && intent && !separateRequest) {
      return offer(updated);
    }
  }

  return { reply, afterAnswer };
}
