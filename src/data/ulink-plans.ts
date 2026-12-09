export const monthlyPriceLabel = "MXN al mes + IVA";
export const standardImplementationPrice = "$2,500 MXN + IVA";

export const plans = {
  quirofanos: {
    title: "Agenda de quirófanos",
    href: "/quirofanos/",
    price: "$1,500",
    scope: [
      "Hasta 5 quirófanos",
      "Una cuenta por función: Recepción, Jefatura de Enfermería, Mantenimiento y Limpieza, y Almacén.",
    ],
    description: "Consulta la disponibilidad por sala, programa cirugías y revisa la ocupación.",
    action: "Solicitar una demostración",
  },
  consultorios: {
    title: "Software para consultorio",
    href: "/consultorios/",
    price: "$999",
    scope: [
      "Hasta 3 médicos en el plan",
      "Hasta 3 recepcionistas en total, una por consultorio",
    ],
    description: "Agenda electrónica, confirmaciones por mensaje, registro de pacientes e historial de consultas.",
    action: "Me interesa para mi consultorio",
  },
  sitioWeb: {
    title: "Sitio web administrado",
    price: "$890",
    scope: [
      "Una página con tus servicios y un botón de contacto",
      "Apoyo con el contenido inicial y configuración SEO básica",
      "Alojamiento, HTTPS y mantenimiento técnico",
      "Un ajuste menor de contenido al mes",
    ],
    description: "La primera mensualidad cubre la puesta en marcha estándar.",
    action: "Consultar sitio web",
  },
};
