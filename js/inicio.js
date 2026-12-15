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
    const {key, name, count, image} = maker;
    const link = create("a", compact ? "directory-link" : "maker-link");
    link.href = `tienda.html?marca=${encodeURIComponent(key)}`;
    link.setAttribute("aria-label", `${name}, ${productCount(count)}`);
    if (!compact) {
      const face = create("span","maker-face");
      const logo = brands.logoUrl(key);
      const fallback = () => {
        face.textContent = name;
        face.classList.add("maker-name");
        if (image) {
          const thumb = create("img","maker-product");
          thumb.alt = "";
          thumb.loading = "lazy";
          thumb.onerror = () => thumb.remove();
          thumb.src = image;
          face.prepend(thumb);
        }
      };
      if (logo) {
        const img = create("img","maker-logo");
        img.alt = name;
        img.loading = "lazy";
        img.referrerPolicy = "no-referrer";
        img.onerror = fallback;
        img.src = logo;
        face.append(img);
      } else fallback();
      link.append(face);
    } else {
      link.dataset.key = searchKey(name);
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
    link.href = `tienda.html?q=${encodeURIComponent(item.code)}`;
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
    info.append(create("small","",brands.labels.get(brands.identify(item)) || item.categoryLabel),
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
        if (!item.active) continue;
        index.push(brands.normalize([item.name,item.code,group.label,item.description].join(" ")));
        if (item.isPromotion) deals.push({...item,categoryLabel:group.label});
        const key = brands.identify(item);
        if (!key) continue;
        const maker = counts.get(key) || {key, name:brands.labels.get(key), count:0};
        maker.count++;
        if (!maker.image && item.image) maker.image = item.image;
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
    byId("brandLinks").replaceChildren(...makers.map(m => makerLink(m)));
    if (directory.open) showDirectory();
    deals.sort((a,b) => b.discountPct - a.discountPct);
    offers.replaceChildren(...deals.slice(0,12).map(offerLink));
    if (!deals.length) offers.append(create("p","","No hay ofertas disponibles por ahora."));
    byId("ofertas").querySelector(".rail-buttons").hidden = deals.length <= 2;
  }

  function move(rail, direction, step = 0) {
    const end = rail.scrollWidth - rail.clientWidth;
    if (end < 1) return;
    const amount = step || rail.clientWidth;
    const next = direction > 0 && rail.scrollLeft >= end-2 ? 0
      : direction < 0 && rail.scrollLeft <= 2 ? end
      : Math.min(end,Math.max(0,rail.scrollLeft + direction*amount));
    rail.scrollTo({left:next,behavior:motion.matches ? "instant" : "smooth"});
  }

  document.querySelectorAll("[data-dir]").forEach(btn => {
    const rail = btn.closest("section").querySelector("[data-rail]");
    btn.onclick = () => move(rail,Number(btn.dataset.dir));
  });
  const pause = byId("pauseBrands");
  let paused = false;
  let timer;
  function syncMotion() {
    clearInterval(timer);
    pause.hidden = motion.matches;
    if (paused || motion.matches || document.hidden || directory.open) return;
    timer = setInterval(() => {
      const bounds = strip.getBoundingClientRect();
      if (bounds.top > window.innerHeight || bounds.bottom < 0 || strip.matches(":hover, :focus-within")) return;
      const [first,second] = byId("brandLinks").children;
      if (second) move(strip,1,second.offsetLeft-first.offsetLeft);
    }, 5000);
  }
  pause.onclick = () => {
    paused = !paused;
    pause.setAttribute("aria-label",paused ? "Reanudar carrusel de marcas" : "Pausar carrusel de marcas");
    pause.setAttribute("aria-pressed",String(paused));
    syncMotion();
  };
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
    offers.replaceChildren(create("p","","No se pudieron cargar las ofertas."));
  }).finally(() => {
    ready = true;
    document.documentElement.classList.remove("page-data-pending","auth-preload");
    document.body.classList.remove("auth-preload");
    syncMotion();
  });
})();
