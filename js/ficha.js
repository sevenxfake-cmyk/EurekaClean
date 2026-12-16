(() => {
  const brands = window.EUREKA_BRANDS;
  // Los textos del editor tienen prioridad. Estas frases describen el tipo de artículo,
  // sin atribuir certificaciones, rendimientos o compatibilidades a una presentación.
  const descriptions = [
    [/^traje .*mameluco/, "Mameluco descartable de una sola pieza para llevar sobre la ropa de trabajo."],
    [/^traje\b/, "Prenda de cuerpo entero para cubrir la ropa durante la jornada de trabajo."],
    [/^guante.*corrugado/, "Guantes con textura corrugada en la superficie de agarre."],
    [/^guante.*descartable/, "Guantes de un solo uso. Elige la talla que se ajuste a tu mano."],
    [/^guantes?\b/, "Guantes de trabajo para cubrir las manos. Revisa la talla y el material antes de elegir."],
    [/^balde.*escurridor/, "Balde con escurridor integrado para retirar el exceso de agua de la mopa al limpiar pisos."],
    [/^balde\b/, "Recipiente para transportar agua durante las tareas de limpieza."],
    [/^(tacho|contenedor)\b/, "Recipiente para la recolección de residuos. Elige la capacidad según el espacio y la frecuencia de vaciado."],
    [/^bolsa .*?(basura|residuo|tacho|relima)/, "Bolsa para recoger residuos. Comprueba que las medidas se ajusten a tu tacho."],
    [/^bolsa\b/, "Bolsa para contener y trasladar materiales. Revisa las medidas y la presentación al elegir."],
    [/^papel higienico/, "Papel higiénico en rollo para el abastecimiento de baños."],
    [/^papel (toalla|interfoliado)/, "Papel absorbente para el secado de manos y la limpieza diaria."],
    [/^dispensador.*(jabon|alcohol)/, "Dispensador para dosificar el producto en puntos de higiene de manos."],
    [/^dispensador/, "Dispensador para mantener los insumos a mano. Verifica el formato de la recarga."],
    [/^rep(uesto)?\b/, "Recambio para reponer la pieza o el consumible original. Revisa el modelo antes de elegir."],
    [/^(ambientador|perfumador|aromatiz)/, "Fragancia para perfumar ambientes como salas, oficinas y zonas comunes."],
    [/^escoba\b|^escobillon\b/, "Utensilio para barrer y reunir el polvo y los residuos sueltos del piso."],
    [/^recogedor/, "Para recoger los residuos después de barrer y trasladarlos al tacho."],
    [/^mopa/, "Mopa para la limpieza de pisos en áreas de paso y espacios amplios."],
    [/^pano/, "Paño para retirar polvo y suciedad de las superficies de uso diario."],
    [/^esponja/, "Esponja para frotar y retirar suciedad. Elige el tipo de fibra según la superficie."],
    [/^jalador/, "Herramienta para arrastrar el exceso de agua de superficies lisas."],
    [/^pad\b/, "Disco para mantenimiento de pisos. Verifica el diámetro y el tipo de acabado que necesitas."],
    [/^cera\b.*(sonax|simoniz)\b/, "Cera para realzar el brillo del acabado exterior del vehículo."],
    [/^jabon .*?(mano|tocador)/, "Jabón para el lavado habitual de las manos."],
    [/^lavavajilla/, "Producto para quitar grasa y restos de comida de la vajilla."],
    [/^detergente/, "Detergente para desprender suciedad durante el lavado. Consulta la dosificación en el envase."],
    [/^desengrasante/, "Producto para remover residuos de grasa de superficies compatibles."],
    [/^limpia\s*vidrio/, "Limpiador para retirar huellas y manchas de vidrios y espejos."],
    [/^cera.*(piso|parquet)/, "Cera para dar brillo y mantener el acabado de los pisos."],
    [/^stretch/, "Película extensible para agrupar y envolver productos durante el transporte."],
    [/^lija\b/, "Abrasivo para preparar superficies antes del acabado."],
    [/^(brocha|rodillo)\b/, "Herramienta para extender pintura sobre la superficie de trabajo."],
    [/^flete/, "Servicio de traslado de tu pedido. La tarifa se confirma según el destino."]
  ];
  const categories = {
    epp: "Artículo de protección personal. Verifica que corresponda a la tarea que vas a realizar.",
    "materiales de limpieza": "Accesorio para las labores de limpieza y mantenimiento de espacios.",
    "limpieza y desinfeccion": "Producto de limpieza. Consulta en la etiqueta los usos y superficies indicados.",
    automotriz: "Producto para el cuidado y mantenimiento de vehículos.",
    "control de plagas": "Producto para el control de plagas. Consulta los usos indicados en el envase.",
    "quimico e industriales": "Producto de uso técnico. Revisa las indicaciones del fabricante para tu aplicación.",
    "papeleria y desechables": "Insumo de papelería o uso descartable para reponer en tu negocio.",
    ambientadores: "Producto para aromatizar espacios interiores."
  };
  function describe(item, category) {
    const name = brands.normalize(item.name).trim();
    return descriptions.find(([pattern]) => pattern.test(name))?.[1]
      || categories[brands.normalize(category).trim()]
      || "Consulta con nuestro equipo si necesitas otra medida o presentación de este artículo.";
  }

  function specs(name, unit) {
    const text = brands.normalize(name);
    const size = text.match(/\btalla\s*[:.-]?\s*(\d+(?:[.,]\d+)?|[x]{0,3}[sml]|unica)\b/);
    const color = text.match(/\b(blanco|blanca|azul|negro|negra|verde|amarillo|amarilla|rojo|roja|gris|naranja|rosado|rosada|beige|celeste|morado|morada|transparente)\b/);
    const measure = text.match(/\b(\d+(?:[.,]\d+)?)\s*(lt|lts|litros?|l|ml|kg|kilos?|gr|g|grs|mt|mts|cm|mm|oz)\b/);
    const values = [];
    if (size) values.push(["Talla", size[1] === "unica" ? "Única" : size[1].toUpperCase()]);
    if (color) values.push(["Color",color[1][0].toUpperCase()+color[1].slice(1)]);
    const pack = text.match(/\bpqt\s*x\s*(\d+)\b/);
    if (pack) values.push(["Paquete",pack[1]+" unid."]);
    if (measure) {
      const units = {lt:"L",lts:"L",litro:"L",litros:"L",l:"L",ml:"ml",kilo:"kg",kilos:"kg",gr:"g",grs:"g",mt:"m",mts:"m"};
      values.push(["Medida", measure[1]+" "+(units[measure[2]] || measure[2])]);
    }
    const sale = brands.normalize(unit || text.match(/\b(und|gln|rollo)$/)?.[1]);
    const label = {und:"Unidad",gln:"Galón",rollo:"Rollo"}[sale] || unit;
    if (label && !pack) values.push(["Venta por", label]);
    if (brands.isRelima({name}) || /\bnacional\b/.test(text)) values.push(["Origen","Nacional"]);
    else if (/\bimportado\b/.test(text)) values.push(["Origen","Importado"]);
    return values;
  }

  function render({name, unit, discount}) {
    const get = id => document.getElementById(id);
    const key = brands.identify({name});
    const brand = get("detailBrand");
    const logo = get("detailLogo");
    const src = brands.logoUrl(key);
    brand.hidden = !key;
    brand.removeAttribute("href");
    if (key) brand.href = "tienda.html?marca=" + encodeURIComponent(key);
    get("detailLabel").textContent = brands.labels.get(key) || "";
    logo.hidden = !src;
    logo.onerror = () => { logo.hidden = true; };
    if (src) logo.src = src;
    else logo.removeAttribute("src");
    const saving = get("detailSaving");
    saving.hidden = !discount;
    saving.textContent = discount ? "−" + discount + "%" : "";
    const list = get("detailSpecs");
    list.replaceChildren(...specs(name,unit).map(([term,value]) => {
      const pair = document.createElement("div");
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = term;
      dd.textContent = value;
      pair.append(dt,dd);
      return pair;
    }));
    list.hidden = !list.children.length;
  }
  window.EUREKA_DETAIL = { describe, render };
})();
