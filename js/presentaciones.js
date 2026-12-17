(() => {
  const brands = window.EUREKA_BRANDS;
  const scents = [
    "Abrazos de vainilla","Alegría floral y frutos rojos","Arrullos de bebé","Agua marina",
    "Bebé","Bouquet de jazmín","Bouquette","Brisa marina","Campos de lavanda",
    "Campos de manzana y canela","Caricias de bebé","Carro nuevo","Cereza","Chicle","Citrus",
    "Coco","Eucalipto","Feria floral","Floral","Flores de primavera","Fresa","Frescura campestre",
    "Frescura cítrica","Frutal","Frutos rojos","Frutos rojos y lavanda","Hawaiian Breeze",
    "Jardín de rosas","Lavanda","Limón","Manzana","Manzana canela","Manzana y canela","Melón",
    "Mora radiante","Paraíso azul","Pasión cítrica","Pino","Potpourri de flores",
    "Primavera","Rosas","Sandía","Vainilla","Vainilla francesa"
  ];
  const colors = [
    "Aluminio","Amarillo Caterpillar","Amarillo limón","Azul martillo","Celeste cielo","Chocolate",
    "Cromo premium","Medium blue","Oro premium","Roja fuego","Roja oscuro","Silver gray","Silver",
    "Verde hoja","Verde irlandés","Blanco mate","Blanco brillante","Negra brillante","Roja brillante",
    "Amarillo","Amarilla","Azul","Azul claro","Azul oscuro","Beige","Blanco","Blanca",
    "Blanco humo","Celeste","Crema","Dorado","Fucsia","Gris","Marrón","Morado","Morada",
    "Naranja","Negro","Negra","Negro mate","Negra mate","Plomo","Roja","Rojo","Rosado","Rosada",
    "Transparente","Turquesa","Verde","Verde claro","Verde oscuro","Violeta","Neutral"
  ];
  function vocabulary(labels) {
    const words = new Map(labels.map(label => [brands.normalize(label), label]));
    const keys = [...words.keys()].sort((a,b) => b.length - a.length);
    return { words, pattern: new RegExp("\\b(?:" + keys.join("|") + ")\\b") };
  }
  const finishes = vocabulary(colors);
  const color = vocabulary(colors.filter(label=>label!=="Aluminio"));
  const aroma = vocabulary(scents);
  const units = {lt:"L",lts:"L",litro:"L",litros:"L",l:"L",kilo:"kg",kilos:"kg",gr:"g",grs:"g",mt:"m",mts:"m",gln:"gal"};
  const sortOrder = ["Capacidad","Contenido","Medida","Ancho","Longitud","Diámetro","Peldaños","Número","Talla","Grano","Calibre","Espesor","Paquete","Color","Aroma"];
  const collator = new Intl.Collator("es", {numeric:true});
  const sizes = ["XXXS","XXS","XS","S","M","L","XL","XXL","XXXL"];
  const magnitude = {"L":1000,kg:1000,m:1000,cm:10};
  function compare(a,b) {
    if (a === "Normal" || b === "Normal") return Number(b === "Normal") - Number(a === "Normal");
    if (sizes.includes(a) && sizes.includes(b)) return sizes.indexOf(a)-sizes.indexOf(b);
    const number = v => parseFloat(v.replace(",", ".")) * (magnitude[v.split(" ")[1]] || 1);
    return (number(a)-number(b)) || collator.compare(a,b);
  }

  // La clave conserva la categoría, la marca y todo el nombre salvo atributos reconocidos.
  // No se eliminan concentraciones, nombres de líneas ni números de modelo genéricos.
  function parse(item) {
    const full = brands.normalize(item.name).trim().replace(/\s+/g," ");
    let base = full.replace(/\s+(und|gln)$/, "");
    const fields = {};
    const family = [];
    const take = (pattern, field, format, type = field) => {
      const m = base.match(pattern);
      if (!m || fields[field]) return;
      fields[field] = format(m);
      family.push(type);
      base = base.replace(pattern," ");
    };
    if (/^(ambientador|perfumador|aromatizante|rep(uesto)? .*aromatizante|rep(uesto)? .*ambientador|limpia todo|jabon liquido|desinfectante|silicona para cueros|detergente|lavavajilla)\b/.test(full)) {
      take(aroma.pattern,"Aroma",m => aroma.words.get(m[0]));
    }
    if (/^(bolsa|tacho|papelera|contenedor|pad|guante|traje|mascarilla|tocas|cubrezapatos|dispensador|mandil|balde|cera|cinta|escoba|escobillon|mopa|rep(uesto)? de mopa|pano|trapo|franela|recogedor|jalador|pintura|stretch|esponja|palo|cilindro|rodillo|botella|carrito|base|mango|mechon|disco de piso|cintillo|trapeador)\b/.test(full)) {
      const palette = full.startsWith("pintura ") ? finishes : color;
      const pair = base.match(/\b([a-z]+)[/-]([a-z]+)\b/);
      if (pair && palette.words.has(pair[1]) && palette.words.has(pair[2])) {
        fields.Color = palette.words.get(pair[1]) + " / " + palette.words.get(pair[2]);
        base = base.replace(pair[0]," ");
        family.push("Color");
      } else take(palette.pattern,"Color",m => palette.words.get(m[0]));
    }
    take(/\btalla\s*[:.-]?\s*(\d+(?:[.,]\d+)?|x{0,3}[sml]|unica)\b/,"Talla",m => m[1]==="unica"?"Única":m[1].toUpperCase());
    take(/\bpqt?\s*x\s*(\d+)\b(?:\s+hojas\b)?/,"Paquete",m => m[1]+(m[0].endsWith("hojas")?" hojas":" unid."),full.includes("hojas")?"hojas":"paquete");
    if (/^escalera\b/.test(full)) take(/\b(\d+) pasos\b/,"Peldaños",m=>m[1]);
    if (/^guante\b/.test(full)) take(/\bcalibre\s*(\d+)\b/,"Calibre",m=>m[1]);
    if (/^bolsa\b/.test(full)) take(/\b(\d+(?:[.,]\d+)?)\s*micras\b/,"Espesor",m=>m[1]+" micras");
    if (/^(lija|disco de lija)\b/.test(full)) take(/#\s*(\d+)\b/,"Grano",m=>"#"+m[1]);
    if (/^(tacho|contenedor|papelera)\b/.test(full)) take(/#\s*(\d+)\b/,"Número",m=>"#"+m[1]);
    if (/^(bolsa|relima|pano|franela|trapo)\b/.test(full)) {
      take(/\b(\d+)\s*x\s*(\d+)\s*(cm|mm)?\b/,"Medida",m=>m[1]+" × "+m[2]+(m[3]?" "+m[3]:""),"dimensiones");
    }
    if (/^cinta\b/.test(full)) {
      take(/\b(\d+(?:[.,]\d+)?)\s*mm(?=\s*x)/,"Ancho",m=>m[1]+" mm");
      take(/x\s*(\d+(?:[.,]\d+)?)\s*(yd|mt|mm)\b/,"Longitud",m=>m[1]+" "+(units[m[2]]||m[2]));
    }
    if (/^(pad|brocha|rodillo|stretch|espatula|cinta|disco|cono de pvc|llave stilson)\b/.test(full)) {
      const axis = /^(pad|disco)\b/.test(full) ? "Diámetro" : /^(cono|llave)\b/.test(full) ? "Medida" : "Ancho";
      take(/\b(\d+"\d+\/\d+|(?:\d+ )?\d+\/\d+"|\d+(?:[.,]\d+)?")/,axis,m=>m[1].replace(/"(.+)/," $1").replace(/"$/,"")+"″","pulgadas");
    }
    // 3M es una marca. El metro se registra como MT o MTS en este inventario.
    const quantity = /\b(\d+\/\d+|\d+(?:[.,]\d+)?)\s*(lt|lts|litros?|l|ml|kg|kilos?|gr|g|grs|mt|mts|cm|mm|oz|yd|gln)\b/;
    const match = base.match(quantity);
    if (match) {
      const u = units[match[2]] || match[2];
      const capacity = /^(balde|tacho|contenedor|bolsa|cilindro|botella|dispensador|vaso|bidon|papelera|pulverizador)\b/.test(full);
      const type = ["L","ml","gal"].includes(u) ? "volumen" : ["g","kg"].includes(u) ? "peso" : u==="oz"?"oz":"longitud";
      const field = type==="longitud" ? (fields.Ancho?"Longitud":"Medida") : capacity?"Capacidad":"Contenido";
      take(quantity,field,m=>m[1]+" "+u,type);
    } else if (full.endsWith(" gln")) {
      fields.Contenido = "Galón";
      family.push("volumen");
    }
    // Las bolsas por paquete sin micraje son la presentación normal de la misma familia.
    // Mantener separadas las bolsas por litros, por dimensiones, con asa y en rollo.
    if (/^bolsa \d/.test(full) && fields.Paquete && (fields.Capacidad || fields.Medida) && !fields.Espesor) {
      fields.Espesor = "Normal";
      family.push("Espesor");
    }
    const key = JSON.stringify([item.categoryKey || item.categoryLabel, brands.identify(item),
      base.trim().replace(/\s+/g," "),family.sort()]);
    return { item, key, fields };
  }

  // Los índices se descartan al cambiar el inventario activo o la configuración del editor.
  let indexedItems;
  let groups;
  function variants(items, code) {
    if (items !== indexedItems) {
      const families = new Map();
      groups = new Map();
      for (const item of items) {
        if (!item.code || item.active === false) continue;
        const row = parse(item);
        if (!Object.keys(row.fields).length) continue;
        if (!families.has(row.key)) families.set(row.key,[]);
        families.get(row.key).push(row);
      }
      for (const rows of families.values()) {
        if (rows.length < 2) continue;
        const axes = sortOrder.filter(field => rows.every(r=>r.fields[field]) && new Set(rows.map(r=>r.fields[field])).size>1);
        // Si dos códigos tienen exactamente las mismas opciones, no elegir uno arbitrariamente.
        if (!axes.length || new Set(rows.map(r=>JSON.stringify(axes.map(f=>r.fields[f])))).size !== rows.length) continue;
        for (const row of rows) groups.set(row.item.code, {rows,axes,current:row});
      }
      indexedItems = items;
    }
    return groups.get(code);
  }

  function render(group, change, focusField) {
    const root = document.getElementById("detailOptions");
    root.replaceChildren();
    root.hidden = !group;
    if (!group) return;
    const { rows, axes, current } = group;
    let pool = rows;
    let nextFocus;
    for (const field of axes) {
      const value = current.fields[field];
      const options = [...new Set(pool.map(row=>row.fields[field]))].sort(compare);
      const candidates = pool;
      pool = pool.filter(row=>row.fields[field]===value);
      function select(option) {
        if (option === value) return;
        const matching = candidates.filter(row=>row.fields[field]===option);
        // Mantener las otras opciones siempre que exista esa combinación.
        const score = row => axes.filter(f=>row.fields[f]===current.fields[f]).length;
        const best = matching.reduce((a,b)=>score(a)>=score(b)?a:b);
        change(best.item,field);
      }
      const section = document.createElement("fieldset");
      const legend = document.createElement("legend");
      legend.textContent = field==="Contenido"?"Presentación":field;
      section.append(legend);
      if (options.length===1) {
        const single = document.createElement("strong");
        single.textContent=value;
        section.append(single);
      } else if (options.length>5 || options.join("").length>32) {
        const dropdown = document.createElement("select");
        dropdown.setAttribute("aria-label",legend.textContent);
        for (const label of options) dropdown.add(new Option(label,label,false,label===value));
        dropdown.addEventListener("change",()=>select(dropdown.value));
        if (focusField===field) nextFocus=dropdown;
        section.append(dropdown);
      } else {
        const choices = document.createElement("div");
        choices.className = "detail-choices";
        for (const label of options) {
          const button = document.createElement("button");
          button.type="button";
          button.setAttribute("aria-pressed",String(label===value));
          button.textContent=label;
          button.addEventListener("click",()=>select(label));
          if (focusField===field && label===value) nextFocus=button;
          choices.append(button);
        }
        section.append(choices);
      }
      root.append(section);
    }
    nextFocus?.focus({preventScroll:true});
  }
  window.EUREKA_VARIANTS = {variants,parse,render};
})();
