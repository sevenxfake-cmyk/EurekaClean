(() => {
  const footer = document.querySelector("footer.store-foot");
  if (footer) {
    const home = document.body.classList.contains("page-index") ? "" : "index.html";
    footer.innerHTML = `
    <div class="foot-grid">
      <div class="foot-intro">
        <a class="foot-brand" href="${home || "#inicio"}" aria-label="Eureka Clean, inicio">
          <img src="img/logo.png" width="132" height="199" alt=""><span>Eureka<b>Clean</b></span>
        </a>
        <p>Productos de limpieza para empresas, edificios y hogares.</p>
        <a class="foot-location" href="acerca.html#entregas"><svg class="ico" aria-hidden="true"><use href="#i-truck"/></svg> Despachos en Lima y Callao</a>
      </div>
      <nav aria-labelledby="foot-shop">
        <h2 id="foot-shop">Tienda</h2>
        <a href="tienda.html">Catálogo</a>
        <a href="${home}#homeBrands">Marcas</a>
        <a href="${home}#ofertas">Ofertas</a>
        <a href="proforma.html">Mi proforma</a>
      </nav>
      <nav aria-labelledby="foot-about">
        <h2 id="foot-about">Eureka Clean</h2>
        <a href="acerca.html">Nosotros</a>
        <a href="acerca.html#entregas">Cobertura y entregas</a>
        <a href="${home}#blog-limpieza">Guía de limpieza</a>
        <a href="contacto.html">Contacto</a>
        <a href="contacto.html#privacidad">Privacidad</a>
      </nav>
      <div class="foot-contact">
        <h2>Atención comercial</h2>
        <a href="tel:+51981292376"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5q0-2 2-2h3l2 5-2 2a14 14 0 0 0 6 6l2-2 5 2v3q0 2-2 2C11 21 3 13 3 5Z"/></svg>+51 981 292 376</a>
        <a href="mailto:eurekaverdeweb@gmail.com"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 6 9 7 9-7"/></svg>eurekaverdeweb@gmail.com</a>
        <span><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>Lun. a sáb. de 8 a. m. a 6 p. m.</span>
      </div>
    </div>
    <div class="foot-coast" aria-hidden="true" data-appear>
      <svg class="foot-van" viewBox="0 0 92 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
        <path fill="#0c493b" d="M15 37V8q0-3 3-3h43v10h12l11 13v9H15Z"/>
        <path d="M61 15v22m6-17h5l6 8H67zM3 15h8M0 22h9m-4 7h6"/>
        <g fill="#06392e"><circle cx="29" cy="38" r="6"/><circle cx="72" cy="38" r="6"/></g>
        <path d="M29 38h.2m42.8 0h.2" stroke-width="4"/>
        <path fill="currentColor" stroke="none" d="M30 21a8 8 0 1 1 16 0q-8-6-16 0Z"/>
        <path d="M38 30v-5q-5 0-7-3 7-5 14 0-2 3-7 3"/>
      </svg>
    </div>
    <div class="foot-end">
      <span>© Eureka Clean &nbsp;·&nbsp; Lima, Perú</span>
      <a href="#inicio">Volver arriba <svg class="ico" aria-hidden="true"><use href="#i-arrow"/></svg></a>
    </div>
    `;
  }

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("ec-enter");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.08 });
    document.querySelectorAll("[data-appear]").forEach(section => observer.observe(section));
  }
})();

(() => {
  if(document.body.matches(".page-editor,.proforma-print-mode") || location.search.includes("print=1"))return;
  const current=location.pathname.split("/").pop()||"index.html";
  const nav=document.createElement("nav");
  nav.className="quick-store";
  nav.setAttribute("aria-label","Accesos rápidos");
  const offer=current==="tienda.html" && new URLSearchParams(location.search).get("ofertas")==="1";
  const active=offer?"tienda.html?ofertas=1":current.replace("proforma-enviar","proforma");
  nav.innerHTML=[["index.html","home","Inicio"],["tienda.html","grid","Catálogo"],["tienda.html?ofertas=1","tag","Ofertas"],["proforma.html","cart","Proforma"],["contacto.html","chat","Contacto"]].map(([url,icon,title])=>{
    const shape=icon==="home"?'<path d="M3 10 12 3l9 7v11h-6v-7H9v7H3Z"/>':icon==="chat"?'<path d="M21 11a9 9 0 0 1-13 8l-5 2 1.5-5A9 9 0 1 1 21 11ZM8 10h8m-8 4h5"/>':`<use href="#i-${icon}"/>`;
    return `<a href="${url}" ${active===url?'aria-current="page"':""}><svg class="ico" aria-hidden="true">${shape}</svg>${title}${icon==="cart"?"<small hidden></small>":""}</a>`;
  }).join("");
  document.body.append(nav);
  const count=document.querySelector(".shopbar .nav-cart-count");
  if(count){
    const badge=nav.querySelector("small");
    const sync=()=>{
      badge.hidden=count.hidden||!Number(count.textContent);
      badge.textContent=count.textContent;
    };
    new MutationObserver(sync).observe(count,{attributes:true,childList:true,subtree:true});
    sync();
  }
  const photo=document.getElementById("productPreviewImage");
  if(!photo)return;
  const zoom=document.createElement("button");
  zoom.type="button";
  zoom.className="photo-zoom";
  photo.parentElement.append(zoom);
  function setZoom(on){
    photo.classList.toggle("enlarged",on);
    zoom.setAttribute("aria-label",on?"Reducir imagen":"Ampliar imagen");
    zoom.setAttribute("aria-pressed",String(on));
    zoom.innerHTML=`<svg class="ico"><use href="#i-${on?"collapse":"expand"}"/></svg>`;
  }
  zoom.onclick=photo.onclick=()=>setZoom(!photo.classList.contains("enlarged"));
  photo.onpointermove=e=>{
    const r=photo.parentElement.getBoundingClientRect();
    if(e.pointerType==="mouse")photo.style.transformOrigin=`${100*(e.clientX-r.left)/r.width}% ${100*(e.clientY-r.top)/r.height}%`;
  };
  photo.onpointerleave=()=>photo.style.transformOrigin="";
  new MutationObserver(()=>setZoom(false)).observe(photo,{attributes:true,attributeFilter:["src"]});
  setZoom(false);
})();
