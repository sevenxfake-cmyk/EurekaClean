(() => {
  const CATALOG_SYNC_KEY = "eurekaclean_catalog_sync_v2";
  let staticCatalogCache = null;
  let staticCatalogPromise = null;

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function getFallbackBaseCatalogData() {
    return staticCatalogCache ? clone(staticCatalogCache) : {};
  }

  function sanitizeText(value, maxLen) {
    return String(value || "").replace(/\s+/g, " ").trim().slice(0, maxLen);
  }

  function sanitizeCode(value) {
    const code = sanitizeText(value, 40).toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9-]{2,39}$/.test(code)) return "";
    return code;
  }

  function normalizeImagePath(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";

    let image = raw.replace(/\\/g, "/");
    const lower = image.toLowerCase();

    if (/^[a-z]:\//i.test(image)) {
      const imgIndex = lower.indexOf("/img/");
      if (imgIndex >= 0) {
        image = image.slice(imgIndex + 1);
      }
    } else if (lower.startsWith("/img/")) {
      image = image.slice(1);
    }

    return image.trim();
  }

  function sanitizeImageUrl(value, allowEmpty = true) {
    const image = normalizeImagePath(value);
    if (!image) return allowEmpty ? "" : "";
    if (image.length > 600) return "";
    if (/^(https?:\/\/|data:image\/|img\/|\/img\/|\.\/img\/|\.\.\/img\/)/i.test(image)) return image;
    return "";
  }

  function parseNumber(value) {
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
  }

  function clampDiscount(value) {
    const num = parseNumber(value);
    if (num === null) return 0;
    return Math.max(0, Math.min(90, Number(num.toFixed(2))));
  }

  const buildDefaultPromoMap=()=>({});
  function emitCatalogChange() {
    window.dispatchEvent(new CustomEvent("catalog:changed"));
  }

  function normalizeBackendCatalog(rawCatalog) {
    const source = rawCatalog && typeof rawCatalog === "object" ? rawCatalog : {};
    const normalized = {};

    Object.entries(source).forEach(([categoryKey, categoryData]) => {
      const safeCategoryKey = sanitizeText(categoryKey, 60);
      if (!safeCategoryKey) return;
      const label = sanitizeText(categoryData && categoryData.label, 80) || safeCategoryKey;
      const sourceItems = categoryData && Array.isArray(categoryData.items) ? categoryData.items : [];

      const items = sourceItems
        .map((item) => {
          const code = sanitizeCode(item && item.code);
          if (!code) return null;
          const name = sanitizeText(item && item.name, 120);
          if (!name) return null;
          const priceNum = parseNumber(item && item.price);
          if (priceNum === null || priceNum < 0) return null;
          return {
            code,
            name,
            description: sanitizeText(item && item.description, 600),
            price: Number(priceNum.toFixed(2)).toFixed(2),
            image: sanitizeImageUrl(item && item.image, true),
            stock: Number.isInteger(item.stock)?item.stock:null,
            discountPct: clampDiscount(item && item.discountPct),
            active: item && typeof item.active === "boolean" ? item.active : true,
            isCustom: Boolean(item && item.isCustom)
          };
        })
        .filter(Boolean);

      normalized[safeCategoryKey] = { label, items };
    });

    return normalized;
  }

  function catalogsEqual(left, right) {
    if (!left || !right) return false;
    try {
      return JSON.stringify(left) === JSON.stringify(right);
    } catch (error) {
      return false;
    }
  }

  const refreshBackendCatalog=()=>loadStaticCatalog();
  // Solo reclasificar las filas del grupo de origen. El SKU y las referencias se conservan.
  function organize(catalog) {
    const misc = catalog.varios;
    if (!misc) return;
    const families = [
      ["papeleria-y-desechables","Papelería y desechables","Oficina",/^(ARCHIVADOR|BOLIGRAFO|BORRADOR|CARTULINA|CLIPS|CONTOMETROS|CUADERNO|ENGRAPADOR|ETIQUETAS|FOLDER|GOMA|GRAPAS|HOJAS? (BOND|OPALINA)|LÁPIZ|PERFORADOR|PIZARRA|PLUMON|REGLA|RESALTADOR|SOBRE|STICKERS?|TABLERO|TIJERA|TINTA|TIZA|VINIFAN)\b/],
      ["papeleria-y-desechables","Papelería y desechables","Mesa y descartables",/^(SOMBRILLA PARA TRAGOS|VASO|BANDEJA|COPA|CUCHARITAS|MANTELES|MONDADIENTES|PALITOS|PAPEL ALUMINIO|PISO PARA TORTA|PLATO|SORBETE|TENEDOR)\b/],
      ["limpieza-y-desinfeccion","Limpieza y desinfección","Cuidado de superficies",/^(BRILL|DISCO ACTIVO|LIMPIADOR|LUSTRAMUEBLE|MANTENEDOR|PINO|PULIDOR|RENOVADOR|REPUESTO PULIDOR|SHAMPOO PARA ALFOMBRAS|VINAGRE)\b/],
      ["higiene-personal","Higiene personal","Cuidado personal",/^(ACONDICIONADOR|BLOQUEADOR|CEPILLO DENTAL|CREMA DENTAL|GEL DE DUCHA|PAÑITOS|SHAMPOO)\b/],
      ["materiales-de-limpieza","Materiales de limpieza","Utensilios y repuestos",/^(BASE DE PLASTICO PARA MECHON|DESATORADOR|ENCERADOR|FELPUDO|FRANELA|MANGO|MECHON|PALO|REJILLA|REPUESTO (DE CUCHILLA UNGER|DE ENCERADOR|DE JALADOR|PARA LIMPIADOR)|TAPETE|TOCUYO|WAYPE)\b/],
      ["envases","Envases y almacenamiento","Envases y dispensación",/^(BIDON|BOTELLA|CESTA|CILINDRO|EMBUDO|FRASCO|JARRA|PULVERIZADOR|REPUESTO (DE )?PULVERIZADOR|SACOS?|TAPA|TINA)\b/],
      ["automotriz","Automotriz","Mantenimiento",/^(ACEITE DE DOS TIEMPOS|PASTA PULIDORA)\b/],
      ["epp","EPP","Protección personal",/^(LAVAOJOS|MASCARA|PANTALON|REPUESTO DE FILTRO PARA PARTI)/],
      ["seguridad","Seguridad y señalización","Prevención y señalización",/^(CINTA (ANTIDESLIZANTE|DE SEÑALIZACION|DELIMINATADORA|PELIGRO|REFLECTIVA)|CONO|DETECTOR|EXTINTOR|SILVATO)\b/],
      ["jardineria","Jardinería","Jardín y riego",/^(MOCHILA FUMIGACION|ABONO|ASPERSOR|CARRETILLA|LAMPA|MANGUERA|NITRAFOSCA|PALA|RASTRILLO|TRINCHE)\b/],
      ["ferreteria","Ferretería","Electricidad e iluminación",/^(BATERIAS?|CINTA AISLANTE|ENCHUFE|FOCO|INTERRUPTOR|LINTERNA|LLAVE TERMICA|LUCES|PILA|ROLLOS DE CABLE|TOMACORRIENTE)\b/],
      ["ferreteria","Ferretería","Cintas y fijación",/^(ALAMBRE|CINTA|CINTILLO|CLAVO|PEGAMENTO|PRECINTO|RAFIA|ROLLO DE DRIZA|SOGA)\b/],
      ["ferreteria","Ferretería","Herramientas y accesorios",/^(ACOPLE|ARCO|BANCO DE DOS PASOS|BARRETA|BOMBA|BOQUILLA|CARDA|CINCEL|COMBA|CONEXION|CUCHILLA|DESARMADOR|DISCO|ESCALERA|ESCOBILLA DE (ACERO|COPA)|FORMADOR|HOJA DE SIERRA|INFLADOR|JUEGO|LLAVE|MASILLA|OCRE|PICO|PISTOLA|REPUESTO DE CUCHILLA PARA CUTER|RODILLO|TABLAS|TUBO|VALVULA)\b/]
    ];
    misc.items=misc.items.filter(item=>{
      const rule=families.find(([, , ,pattern])=>pattern.test(item.name));
      if (!rule) return true;
      const [key,label,group]=rule;
      const target=catalog[key] ||= {label,items:[]};
      item.description=item.description.replace(/Categoria origen: VARIOS/i,
        `Categoria origen: ${target.label} | Subcategoria origen: ${group}`);
      target.items.push(item);
      return false;
    });
  }

  // Una edición, incluida la transposición de dos letras. Las medidas y marcas cortas son exactas.
  function near(a,b) {
    if (a.length<5 || Math.abs(a.length-b.length)>1 || /\d/.test(a+b)) return false;
    if (a.length>b.length) return near(b,a);
    let i=0;
    while(i<a.length && a[i]===b[i]) i++;
    if(a.length!==b.length) return a.slice(i)===b.slice(i+1);
    return a.slice(i+1)===b.slice(i+1) ||
      (a[i]===b[i+1] && a[i+1]===b[i] && a.slice(i+2)===b.slice(i+2));
  }
  function search(items,terms,describe) {
    const candidates=items.map(item=>[item,describe(item)]);
    const matches=fuzzy=>candidates.filter(([,text])=>{
      let words;
      return terms.every(term=>{
        if(window.EUREKA_BRANDS?.productLines.has(term)) return text.split(/\W+/).includes(term);
        if(text.includes(term))return true;
        if(!fuzzy || term.length<5 || /\d/.test(term))return false;
        words ||= text.split(/\s+/);
        return words.some(word=>near(term,word));
      });
    }).map(([item])=>item);
    const exact=matches(false);
    return exact.length?exact:matches(true);
  }
  async function readPrices(){
    try{
      const res=await fetch("/api/gestion?catalog=1",{signal:AbortSignal.timeout(10000)});
      if(!res.ok)throw Error();
      return await res.json();
    } catch {
      throw Error("No se pudieron verificar precios y disponibilidad.");
    }
  }

  async function loadStaticCatalog() {
    if (staticCatalogPromise) return staticCatalogPromise;

    staticCatalogPromise = (async () => {
      try {
        const [response,prices] = await Promise.all([fetch("/catalogo_exportado.json", { cache: "no-cache" }),readPrices()]);
        if (!response.ok) return false;
        const payload = await response.json();
        for(const [code,product] of Object.entries(prices)){
          if(product.categoryKey && Object.hasOwn(payload,product.categoryKey)){
            payload[product.categoryKey].items.push({...product,code});
          }
        }
        for (const group of Object.values(payload)) {
          for(const item of group.items){
            const patch=prices[item.code];
            if(patch)Object.assign(item,patch);
          }
        }
        const normalized = normalizeBackendCatalog(payload);
        organize(normalized);
        if (!Object.keys(normalized).length) return false;

        const changed = !catalogsEqual(staticCatalogCache, normalized);
        Object.values(normalized).forEach(group => group.items.forEach(item => { item.isCustom = false; }));
        staticCatalogCache = normalized;
        if (changed) emitCatalogChange();
        return changed;
      } catch (error) {
        console.warn("No se pudo cargar el catálogo.", error);
        const region=document.querySelector("main");
        if(region&&!document.getElementById("catalogIssue")&&document.querySelector(".family-tile")){
          const alert=document.createElement("p");
          alert.id="catalogIssue";
          alert.setAttribute("role","alert");
          alert.textContent="No se pudieron actualizar los productos. ";
          const link=document.createElement("a");
          link.textContent="Volver a cargar";link.href=location.href;
          alert.append(link);region.prepend(alert);
        }
        return false;
      }
    })();

    return staticCatalogPromise;
  }

  const getCatalogConfigMap=()=>({});
  const getCatalogData=()=>getFallbackBaseCatalogData();
  function applyConfigToItem(item, configMap, defaultPromoMap) {
    const source = item && typeof item === "object" ? item : {};
    const sourceCode = sanitizeCode(source.code);
    const basePrice = Math.max(0, Number(source.price || source.basePrice || 0));
    const entry = sourceCode ? (configMap[sourceCode] || {}) : {};
    const sourceDiscount = parseNumber(source.discountPct);
    const defaultDiscount = sourceDiscount !== null
      ? clampDiscount(sourceDiscount)
      : (sourceCode && defaultPromoMap[sourceCode] ? defaultPromoMap[sourceCode] : 0);
    const safeEntryCode = typeof entry.code === "string" ? sanitizeCode(entry.code) : "";
    const code = safeEntryCode || sourceCode;

    const effectiveBasePrice = Number.isFinite(entry.price) ? Math.max(0, Number(entry.price)) : basePrice;
    const discountPct = Number.isFinite(entry.discountPct) ? clampDiscount(entry.discountPct) : clampDiscount(defaultDiscount);
    const sourceActive = typeof source.active === "boolean" ? source.active : true;
    const active = typeof entry.active === "boolean" ? entry.active : sourceActive;
    const name = typeof entry.name === "string" && entry.name.trim()
      ? sanitizeText(entry.name, 120)
      : sanitizeText(source.name, 120);
    const description = Object.prototype.hasOwnProperty.call(entry, "description")
      ? sanitizeText(entry.description, 600)
      : sanitizeText(source.description, 600);
    const image = Object.prototype.hasOwnProperty.call(entry, "image")
      ? sanitizeImageUrl(entry.image, true)
      : sanitizeImageUrl(source.image, true);

    // Redondeo monetario a céntimos: evita diferencias entre navegador y servidor.
    const discountedPrice = Math.round((Math.round(effectiveBasePrice * 100) * (100 - discountPct)) / 100) / 100;
    const finalPrice = Number(Math.max(0, discountedPrice).toFixed(2));

    return {
      ...source,
      sourceCode,
      code,
      name,
      description,
      image,
      basePrice: Number(effectiveBasePrice.toFixed(2)),
      price: finalPrice.toFixed(2),
      originalPrice: Number(effectiveBasePrice.toFixed(2)).toFixed(2),
      discountPct,
      isPromotion: discountPct > 0,
      active,
      isCustom: Boolean(source.isCustom)
    };
  }

  function getCatalogWithConfig() {
    const catalog = getCatalogData();
    const configMap = getCatalogConfigMap();
    const defaultPromoMap = {};
    const withConfig = {};

    Object.entries(catalog).forEach(([categoryKey, categoryData]) => {
      withConfig[categoryKey] = {
        ...categoryData,
        items: categoryData.items.map((item) => applyConfigToItem(item, configMap, defaultPromoMap))
      };
    });

    return withConfig;
  }

  window.EUREKA_CATALOG = {CATALOG_SYNC_KEY,getCatalogData,search,getCatalogWithConfig,
    refreshBackendCatalog,getCatalogConfigMap,applyConfigToItem,buildDefaultPromoMap,clampDiscount};
  window.addEventListener("storage",event=>{
    if(event.key===CATALOG_SYNC_KEY)location.reload();
  });
  loadStaticCatalog();
})();
