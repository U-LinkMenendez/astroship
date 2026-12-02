const TelefonoPande = (() => {
  const lib = globalThis.libphonenumber;
  const nombres = typeof Intl.DisplayNames === "function"
    ? new Intl.DisplayNames(["es"], { type: "region" })
    : null;
  const mexicoConPrefijo = /^521?\d{10}$/;
  const preferidos = ["MX", "US", "CA"];
  const paises = (lib?.getCountries() || []).map(id => ({
    id,
    nombre: nombres?.of(id) || id,
    prefijo: lib.getCountryCallingCode(id)
  }));
  const orden = id => preferidos.includes(id) ? preferidos.indexOf(id) : preferidos.length;
  paises.sort((a, b) => orden(a.id) - orden(b.id) || a.nombre.localeCompare(b.nombre, "es"));

  function limpiar(valor) {
    const texto = String(valor ?? "").normalize("NFKC").trim();
    if (!/^\+?[\d\s().-]+$/.test(texto)) return "";
    return texto.replace(/[\s().-]/g, "").replace(/^00/, "+");
  }

  function analizar(valor, pais, guardado = false) {
    let telefono = limpiar(valor);
    if (!telefono) return null;

    if (telefono[0] !== "+" &&
        ((guardado && telefono.length > 10) || (pais === "MX" && mexicoConPrefijo.test(telefono)))) {
      telefono = "+" + telefono;
    }
    // El prefijo 1 de los móviles mexicanos también se recibe de contactos de WhatsApp.
    telefono = telefono.replace(/^\+521(\d{10})$/, "+52$1");
    const numero = lib?.parsePhoneNumberFromString(telefono, {
      defaultCountry: pais || undefined,
      extract: false
    });
    return numero?.isPossible() ? numero : null;
  }

  function enlazar(pais, campo) {
    if (paises.length) {
      pais.replaceChildren(...paises.map(({ id, nombre, prefijo }) =>
        new Option(`+${prefijo} · ${nombre}`, id, id === "MX", id === "MX")
      ), new Option("Otro prefijo", ""));
    }

    function mostrar(numero) {
      const prefijo = numero.countryCallingCode;
      const seleccion = paises.find(({ id }) => id === pais.value);
      pais.value = numero.country ||
        (seleccion?.prefijo === prefijo ? seleccion.id : paises.find(p => p.prefijo === prefijo)?.id) ||
        "";
      campo.value = analizar(numero.nationalNumber, pais.value)?.number === numero.number
        ? numero.nationalNumber
        : numero.number;
    }

    campo.addEventListener("change", () => {
      const valor = limpiar(campo.value);
      if (valor[0] !== "+" && !(pais.value === "MX" && mexicoConPrefijo.test(valor))) return;
      const numero = analizar(campo.value, pais.value);
      if (numero) mostrar(numero);
    });

    return {
      pais,
      leer: () => analizar(campo.value, pais.value),
      cargar(valor) {
        pais.value = "MX";
        const numero = analizar(valor, pais.value, true);
        if (numero) mostrar(numero);
        else campo.value = String(valor ?? "");
      }
    };
  }

  return { enlazar };
})();
