interface Offer {
  title: string;
  mxn: string;
  usd: string;
  summary: string;
}

export interface SpecializedService {
  theme: "rescue" | "verify";
  name: string;
  descriptor: string;
  promise: string;
  intro: string;
  seoTitle?: string;
  seoDescription: string;
  action: string;
  whatsappMessage: string;
  nextStep: string;
  features: { title: string; description: string }[];
  specialty?: { title: string; description: string };
  example: {
    label: string;
    title: string;
    description: string;
    outcome: string;
    metrics?: { value: string; label: string }[];
  };
  offers: Offer[];
  additionalOffers: Offer[];
  scope: string;
}

export const rescue: SpecializedService = {
  theme: "rescue",
  name: "U Link Rescue",
  descriptor: "Recuperación de software y automatizaciones",
  promise: "Recupera tu operación.",
  intro: "Diagnosticamos y reparamos aplicaciones, integraciones y procesos que fallan o dejaron de funcionar. Si el sistema puede recuperarse, acordamos qué corregir y cómo verificarlo.",
  seoTitle: "Reparación de automatizaciones y Google Apps Script | U Link Rescue",
  seoDescription: "Diagnóstico y reparación de aplicaciones, integraciones y automatizaciones empresariales. Recupera sistemas en Google Apps Script, Google Workspace y otras plataformas.",
  action: "Solicitar diagnóstico",
  whatsappMessage: "Hola, me interesa U Link Rescue. Tengo un problema con un sistema o automatización y quisiera solicitar una consulta inicial.",
  nextStep: "Consulta inicial de hasta 15 minutos sin costo para entender el problema y definir el siguiente paso.",
  features: [
    { title: "Sistemas que dejaron de funcionar", description: "Revisamos aplicaciones, formularios, agendas o integraciones que fallan y ubicamos el punto donde se interrumpe el proceso." },
    { title: "Automatizaciones que necesitan reparación", description: "Atendemos flujos en Google Apps Script, Google Workspace y servicios conectados por API, según el alcance que acordemos." },
    { title: "Proyectos sin mantenimiento", description: "Evaluamos qué se puede recuperar cuando cambió el equipo que desarrolló el sistema. Documentamos las correcciones y las pruebas de entrega." },
  ],
  specialty: {
    title: "¿Tu automatización de Google Sheets dejó de funcionar?",
    description: "Si un formulario dejó de registrar respuestas, un reporte ya no se genera o una integración dejó de enviar datos, revisamos dónde se interrumpe el proceso. Con el diagnóstico técnico recibes los hallazgos y una propuesta para corregir la falla.",
  },
  example: {
    label: "Ejemplo ilustrativo",
    title: "Una agenda dejó de registrar citas",
    description: "Recepción recibe confirmaciones, pero algunas citas faltan en el calendario compartido. Revisamos el recorrido desde el formulario hasta la agenda.",
    outcome: "El diagnóstico identifica dónde se interrumpe el registro y qué conviene reparar. El equipo puede decidir con un alcance concreto.",
  },
  offers: [
    { title: "Diagnóstico técnico", mxn: "$890 MXN + IVA", usd: "$49 USD + IVA", summary: "Revisión delimitada, hallazgos priorizados, riesgos y una propuesta de intervención." },
    { title: "Reparación de software", mxn: "Desde $2,690 MXN + IVA", usd: "Desde $149 USD + IVA", summary: "Correcciones acordadas, pruebas de funcionamiento y documentación de la entrega." },
  ],
  additionalOffers: [
    { title: "Recuperación avanzada", mxn: "Desde $5,490 MXN + IVA", usd: "Desde $299 USD + IVA", summary: "Recuperación de sistemas, integraciones o flujos con fallas de mayor complejidad." },
    { title: "Auditoría de sistemas abandonados", mxn: "Desde $7,190 MXN + IVA", usd: "Desde $399 USD + IVA", summary: "Evaluación de arquitectura, mantenibilidad y riesgos. Incluye un plan de continuidad." },
    { title: "Mantenimiento preventivo", mxn: "Desde $1,490 MXN al mes + IVA", usd: "Desde $79 USD al mes + IVA", summary: "Revisión y soporte programados con capacidad y alcance acordados." },
  ],
  scope: "Acordamos el alcance y los accesos antes de intervenir. La reparación se cotiza según la complejidad y se entrega con las pruebas realizadas.",
};

export const verify: SpecializedService = {
  theme: "verify",
  name: "U Link Verify",
  descriptor: "Evaluación de chatbots y agentes de IA",
  promise: "Detecta fallas antes de que afecten a tus clientes.",
  intro: "Probamos cómo responde y actúa tu asistente frente a situaciones de atención reales. Documentamos cada hallazgo, su impacto y qué conviene corregir.",
  seoDescription: "Evaluación funcional de chatbots y agentes de IA para empresas y agencias. Recibe escenarios de prueba, evidencias, hallazgos priorizados y recomendaciones.",
  action: "Solicitar evaluación",
  whatsappMessage: "Hola, me interesa U Link Verify. Quisiera evaluar un chatbot o agente de inteligencia artificial.",
  nextStep: "Cuéntanos qué asistente quieres evaluar y cuáles son las tareas más importantes para tu negocio.",
  features: [
    { title: "Exactitud y reglas de negocio", description: "Comprobamos que el asistente mantenga las reglas acordadas y responda con información coherente sobre servicios, horarios y condiciones." },
    { title: "Acciones y atención al cliente", description: "Evaluamos si registra citas o solicitudes correctamente, maneja casos fuera de alcance y transfiere la conversación cuando corresponde." },
    { title: "Hallazgos que puedes corregir", description: "Entregamos los escenarios, los resultados y las recomendaciones priorizadas. Algunos paquetes incluyen reevaluación de los hallazgos acordados." },
  ],
  example: {
    label: "Informe de ejemplo con datos ficticios",
    title: "Confirmó una cita que la agenda no registró",
    description: "En este escenario de prueba, el asistente comunicó al cliente que su cita estaba confirmada, aunque el sistema de agenda aún no la había guardado.",
    outcome: "Recomendación. Confirmar la cita al cliente cuando el sistema de agenda devuelva un registro verificable.",
    metrics: [
      { value: "60", label: "Escenarios" },
      { value: "73.3 %", label: "Aprobación (44 de 60)" },
      { value: "3", label: "Hallazgos críticos" },
    ],
  },
  offers: [
    { title: "Verify Express", mxn: "$2,690 MXN + IVA", usd: "$149 USD + IVA", summary: "Hasta 20 escenarios de prueba, clasificación de hallazgos e informe ejecutivo." },
    { title: "Verify Professional", mxn: "$7,190 MXN + IVA", usd: "$399 USD + IVA", summary: "Hasta 60 escenarios, evidencias, recomendaciones de mejora y una reevaluación delimitada." },
  ],
  additionalOffers: [
    { title: "Verify Monitor", mxn: "$1,790 MXN al mes + IVA", usd: "$99 USD al mes + IVA", summary: "Hasta 20 escenarios acordados para revisar regresiones cada mes y documentar los resultados." },
    { title: "Verify Agency Partner", mxn: "Cotización personalizada", usd: "Cotización personalizada", summary: "Evaluación para agencias con varios asistentes y opción de entregar bajo su marca." },
  ],
  scope: "Evaluamos el comportamiento funcional del asistente con autorización, escenarios acordados y datos de prueba. El informe documenta el alcance y los resultados observados.",
};
