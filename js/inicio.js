(() => {
  const byId = id => document.getElementById(id);
  const api = window.EUREKA_CATALOG;
  const brands = window.EUREKA_BRANDS;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const directory = byId("brandDirectory");
  const input = byId("brandQuery");
  const offers = byId("dealRail");
  const strip = document.querySelector(".maker-window");
  const productCount = n => n === 1 ? "1 producto" : `${n.toLocaleString("es-PE")} productos`;
  const searchKey = v => brands.normalize(v).replace(/[^a-z0-9]+/g,"");
  const create = (type, cls, value) => {
    const el = document.createElement(type);
    el.className = cls;
    if (value !== undefined) el.textContent = value;
    return el;
  };
  let makers = [];

  function makerLink(maker, compact = false) {
    const {key, name, count} = maker;
    const link = create("a", compact ? "directory-link" : "maker-link");
    link.href = `tienda.html?marca=${encodeURIComponent(key)}`;
    link.setAttribute("aria-label", `${name}, ${productCount(count)}`);
    const logo = brands.logoUrl(key);
    if (logo) {
      const face = create("span","maker-face");
      const img = create("img","maker-logo");
      img.alt = compact ? "" : name;
      img.loading = "lazy";
      img.onerror = () => {
        if (compact) face.remove();
        else face.replaceChildren(create("strong","maker-name",name));
      };
      img.src = logo;
      face.append(img);
      link.append(face);
    }
    if (compact) {
      const lines = [...brands.productLines].filter(([,parent]) => parent === key).map(([line]) => line);
      link.dataset.key = [searchKey(name), ...lines].join(" ");
      link.append(create("strong","",name));
    }
    link.append(create("small","",productCount(count)));
    return link;
  }

  function filterDirectory() {
    const query = searchKey(input.value);
    let count = 0;
    for (const link of byId("brandResults").children) {
      link.hidden = !link.dataset.key.includes(query);
      if (!link.hidden) count++;
    }
    byId("matchedBrands").textContent = count
      ? count === 1 ? "1 marca" : `${count} marcas`
      : "No encontramos esa marca. Prueba con otro nombre.";
  }

  function showDirectory() {
    const sorted = makers.slice().sort((a,b) => a.name.localeCompare(b.name, "es", {numeric:true}));
    byId("brandResults").replaceChildren(...sorted.map(m => makerLink(m,true)));
    filterDirectory();
  }

  input.addEventListener("input", filterDirectory);
  byId("allBrands").onclick = () => {
    input.value = "";
    showDirectory();
    directory.showModal();
    syncMotion();
    input.focus();
  };
  byId("closeDirectory").onclick = () => directory.close();
  directory.addEventListener("click", e => {
    if (e.target !== directory) return;
    const box = directory.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) directory.close();
  });

  function offerLink(item) {
    const link = create("a","home-offer");
    link.href = brands.productUrl(item);
    const frame = create("div","offer-photo");
    const picture = create("img","");
    picture.alt = "";
    picture.loading = "lazy";
    picture.referrerPolicy = "no-referrer";
    const noPicture = () => frame.replaceChildren(create("span","","Sin imagen"));
    if (item.image) {
      picture.onerror = noPicture;
      picture.src = item.image;
      frame.append(picture);
    } else noPicture();
    const info = create("div","offer-info");
    const prices = create("div","offer-prices");
    prices.append(create("strong","",`S/ ${item.price}`), create("del","",`S/ ${item.originalPrice}`));
    const action = create("span","offer-action","Ver oferta");
    action.insertAdjacentHTML("beforeend",'<svg class="ico" aria-hidden="true"><use href="#i-arrow"/></svg>');
    info.append(create("small","",brands.productLabel(item)),
      create("h3","",item.name),prices,action);
    link.append(frame,create("span","saving",`−${item.discountPct}%`),info);
    return link;
  }

  function renderHome() {
    const catalog = api.getCatalogData();
    const promos = api.buildDefaultPromoMap(catalog);
    const config = api.getCatalogConfigMap();
    const index = [];
    const deals = [];
    const counts = new Map();
    for (const group of Object.values(catalog)) {
      for (const raw of group.items) {
        const item = api.applyConfigToItem(raw,config,promos);
        if (!item.active || !(Number(item.price)>0)) continue;
        index.push(brands.normalize([item.name,item.code,group.label,item.description].join(" ")));
        if (item.isPromotion) deals.push({...item,categoryLabel:group.label});
        const key = brands.identify(item);
        if (!key) continue;
        const maker = counts.get(key) || {key, name:brands.labels.get(key), count:0};
        maker.count++;
        counts.set(key,maker);
      }
    }
    document.querySelectorAll(".family-tile").forEach(tile => {
      const terms = tile.dataset.query.split(" ");
      const n = index.filter(value => terms.every(term => value.includes(term))).length;
      tile.querySelector("small").textContent = n ? productCount(n) : "Ver productos";
    });
    makers = [...brands.labels.keys()].map(key => counts.get(key)).filter(Boolean);
    byId("homeBrands").hidden = !makers.length;
    byId("allBrands").querySelector("span").textContent = `Ver las ${makers.length} marcas`;
    const withLogo = makers.filter(m => brands.logoUrl(m.key));
    byId("brandLinks").replaceChildren(...withLogo.map(m => makerLink(m)));
    if (directory.open) showDirectory();
    deals.sort((a,b) => b.discountPct - a.discountPct);
    const link=document.querySelector(".see-deals");
    if(link && deals.length) link.lastChild.textContent=" Hasta "+deals[0].discountPct+"% de descuento";
    offers.replaceChildren(...deals.slice(0,12).map(offerLink));
    if (!deals.length) offers.append(create("p","","No hay ofertas disponibles por ahora."));
    byId("ofertas").querySelector(".rail-buttons").hidden = deals.length <= 2;
  }

  function carousel(rail, track, pause, label, delay) {
    let timer, frame;
    let paused = false;

    function stopSlide() {
      cancelAnimationFrame(frame);
      rail.style.scrollSnapType = "";
    }

    function move(direction, auto = false) {
      const end = rail.scrollWidth - rail.clientWidth;
      const [first, second] = track.children;
      if (end < 1 || !second) return;
      const step = second.offsetLeft - first.offsetLeft;
      if (step <= 0) return;
      const start = rail.scrollLeft;
      const page = auto ? 1 : Math.max(1, Math.round(rail.clientWidth / step));
      const wrap = direction > 0 ? start >= end - 2 : start <= 2;
      const target = wrap ? (direction > 0 ? 0 : end)
        : Math.min(end, Math.max(0, (Math.round(start / step) + direction * page) * step));
      stopSlide();
      if (wrap || motion.matches) {
        rail.scrollTo({left:target, behavior:"instant"});
        return;
      }
      // Desplazamiento de duración fija, incluso en pantallas anchas.
      rail.style.scrollSnapType = "none";
      const begin = performance.now();
      function slide(now) {
        const t = Math.min(1, Math.max(0, (now - begin) / 250));
        rail.scrollLeft = start + (target - start) * (1 - (1 - t) ** 3);
        if (t < 1) frame = requestAnimationFrame(slide);
        else stopSlide();
      }
      frame = requestAnimationFrame(slide);
    }

    function schedule() {
      clearInterval(timer);
      pause.hidden = motion.matches;
      if (paused || motion.matches || document.hidden || directory.open) {
        stopSlide();
        return;
      }
      timer = setInterval(() => {
        const bounds = rail.getBoundingClientRect();
        if (bounds.top >= window.innerHeight || bounds.bottom <= 0 || rail.matches(":hover, :focus-within, :active")) return;
        move(1, true);
      }, delay);
    }

    rail.closest("section").querySelectorAll("[data-dir]").forEach(btn => {
      btn.onclick = () => {
        schedule();
        move(Number(btn.dataset.dir));
      };
    });
    for (const event of ["pointerdown", "wheel", "keydown"]) {
      rail.addEventListener(event, () => { stopSlide(); schedule(); }, {passive:true});
    }
    pause.onclick = () => {
      paused = !paused;
      pause.setAttribute("aria-label", `${paused ? "Reanudar" : "Pausar"} carrusel de ${label}`);
      pause.setAttribute("aria-pressed",String(paused));
      schedule();
    };
    return schedule;
  }

  const syncBrands = carousel(strip, byId("brandLinks"), byId("pauseBrands"), "marcas", 2500);
  const syncOffers = carousel(offers, offers, byId("pauseOffers"), "ofertas", 4000);
  function syncMotion() {
    syncBrands();
    syncOffers();
  }
  directory.addEventListener("close",syncMotion);
  motion.addEventListener("change",syncMotion);
  document.addEventListener("visibilitychange",syncMotion);
  window.addEventListener("storage", e => {
    if ([api.CATALOG_EDITOR_KEY,api.CATALOG_CUSTOM_PRODUCTS_KEY,api.CATALOG_SYNC_KEY].includes(e.key)) renderHome();
  });
  // El primer catálogo puede emitir su propio aviso durante la carga.
  let ready = false;
  window.addEventListener("catalog:changed", () => { if (ready) renderHome(); });
  api.refreshBackendCatalog(true).then(renderHome).catch(() => {
    const link=document.querySelector(".see-deals");
    if(link && deals.length) link.lastChild.textContent=" Hasta "+deals[0].discountPct+"% de descuento";
    offers.replaceChildren(create("p","","No se pudieron cargar las ofertas."));
  }).finally(() => {
    ready = true;
    document.documentElement.classList.remove("page-data-pending","auth-preload");
    document.body.classList.remove("auth-preload");
    // Al cargar los carruseles cambia la posición de los enlaces del pie.
    if (["#homeBrands", "#ofertas", "#blog-limpieza"].includes(location.hash)) {
      const section = byId(location.hash.slice(1));
      if (!section.hidden) section.scrollIntoView({block:"start", behavior:"instant"});
    }
    syncMotion();
  });
})();
