(async()=>{
  const auth=window.EUREKA_AUTH;
  if(!auth.storeAccounts)return;
  const $=id=>document.getElementById(id);
  const teamLogin=new URLSearchParams(location.search).get("equipo")==="1";
  if(teamLogin)$("intro").textContent="Ingresa con la cuenta de Google que el administrador autorizó para atender pedidos.";
  const status=msg=>{
    $("identityStatus").textContent=msg;
    $("identityButton").setAttribute("aria-busy",String(Boolean(msg)));
  };
  const preview=window.EUREKA_PREVIEW;
  const change=(mode,path)=>{preview.setMode(mode);location.assign(path)};
  $("tryClient").onclick=()=>change("customer","tienda.html");
  $("tryEditor").onclick=()=>change("admin","editor.html");
  $("shopping").onclick=e=>{e.preventDefault();change("guest","tienda.html")};
  function carryCart(id){
    const prefix="eurekaclean_proforma_";
    const from=prefix+window.EUREKA_DEMO_GUEST_SESSION.email;
    const to=prefix+id;
    try{
      const guest=JSON.parse(localStorage.getItem(from)||"[]");
      if(!Array.isArray(guest)||!guest.length)return;
      const cart=JSON.parse(localStorage.getItem(to)||"[]");
      for(const item of guest){
        const existing=cart.find(i=>i.code===item.code);
        if(existing)existing.qty+=item.qty;
        else cart.push(item);
      }
      localStorage.setItem(to,JSON.stringify(cart));
      localStorage.removeItem(from);
    }catch{status("El carrito de invitado sigue en este dispositivo.")}
  }
  async function signIn({credential}){
    if(!credential)return;
    $("identityError").textContent="";
    status("Verificando tu cuenta…");
    try{
      const {user}=await auth.account("googleLogin",{credential});
      if(!document.cookie.split(/;\s*/).includes("__Host-ec-online=1"))throw Error("Activa las cookies de la tienda para continuar.");
      carryCart(user.id);
      preview.setMode("guest");
      try{localStorage.setItem("ec.accountChange",String(Date.now()))}catch{}
      if(teamLogin && user.staff)location.replace("gestion.html");
      else location.reload();
    }catch(err){
      status("");
      $("identityError").textContent=err.message;
    }
  }
  async function googleButton(){
    const {client,nonce}=await auth.account("googleStart");
    if(!client){
      $("privacy").hidden=true;
      $("intro").textContent="Compra como invitado y prepara tu proforma en minutos.";
      status("El acceso con Google aún no está disponible.");
      return;
    }
    const script=document.createElement("script");
    script.src="https://accounts.google.com/gsi/client";
    script.async=true;
    await new Promise((resolve,reject)=>{
      script.onload=resolve;script.onerror=reject;document.head.append(script);
    });
    google.accounts.id.initialize({client_id:client,nonce,callback:signIn,auto_select:false,ux_mode:"popup"});
    const target=$("identityButton");
    target.setAttribute("aria-busy","true");
    target.hidden=false;
    google.accounts.id.renderButton(target,{theme:"outline",text:"continue_with",shape:"pill",size:"large",
      locale:"es",width:Math.min(400,target.clientWidth)});
    // Espera al botón definitivo sin exponer el contenido provisional del proveedor.
    const deadline=performance.now()+3000;
    while(performance.now()<deadline){
      await new Promise(requestAnimationFrame);
      const frame=target.querySelector("iframe");
      if(!frame && target.querySelector("button"))break;
      if(!frame)continue;
      const rect=frame.getBoundingClientRect(),slot=target.getBoundingClientRect();
      if(rect.height>0 && Math.abs(rect.top-slot.top)<3 && rect.bottom<=slot.bottom+3)break;
    }
    status("");
  }
  const money=n=>"S/ "+Number(n).toLocaleString("es-PE",{minimumFractionDigits:2,maximumFractionDigits:2});
  const date=n=>new Date(n).toLocaleString("es-PE",{timeZone:"America/Lima",dateStyle:"medium",timeStyle:"short"});
  const node=(tag,text,css)=>{
    const el=document.createElement(tag);
    el.textContent=text;
    if(css)el.className=css;
    return el;
  };
  const types={
    quotes:["proformas","proforma.html","Crear proforma","Aquí verás cada proforma que generes con tu cuenta."],
    inquiries:["consultas","contacto.html","Nueva consulta","Aquí verás tus consultas enviadas desde Contacto y las respuestas de Eureka Clean."],
    orders:["pedidos","tienda.html","Ir al catálogo","Cuando envíes un pedido desde una proforma, podrás ver su estado aquí."]
  };
  function historyRow(kind,row){
    const details=document.createElement("details"),head=document.createElement("summary");
    const inquiry=kind==="inquiries",quote=kind==="quotes";
    const title=node("span",inquiry?row.subject:quote?row.serial:row.id);
    const stamp=node("time",date(row.issuedAt||row.created));
    const tag=node("strong",inquiry?(row.answered?"Respondida":"Recibida"):quote?money(row.totalAmount):row.status);
    title.append(stamp);
    head.append(title,tag);
    details.append(head);
    if(inquiry){
      details.append(node("p",[row.id,row.serial].filter(Boolean).join(" · ")),node("p",row.message,"historyMessage"));
      if(row.answered){
        const answer=node("div","","historyReply");
        answer.append(node("b","Eureka Clean · "+date(row.answered)),node("p",row.reply,"historyMessage"));
        details.append(answer);
      }else details.append(node("p","La respuesta aparecerá aquí."));
    }else{
      for(const i of row.items){
        details.append(node("p",`${i.qty} × ${i.name} · ${money((quote?i.price:i.cents/100)*i.qty)}`));
      }
      if(quote){
        const url="proforma-enviar.html?id="+encodeURIComponent(row.id);
        const view=node("a","Ver proforma"),pdf=node("a","Imprimir / PDF");
        view.href=url;
        pdf.href=url+"&print=1";pdf.target="_blank";pdf.rel="noopener";
        details.append(view,pdf);
      }else details.append(node("p","Total "+money(row.total/100)));
    }
    return details;
  }
  function setupHistory(user){
    const box=$("orderList"),more=$("moreHistory"),anchor=$("historyAction");
    const tabs=[...$("historyTabs").querySelectorAll("button")];
    let version=0;
    async function load(kind,before){
      const ticket=++version;
      const [hash,link,label,empty]=types[kind];
      if(!before){
        for(const tab of tabs)tab.setAttribute("aria-pressed",String(tab.dataset.kind===kind));
        anchor.href=link;
        anchor.textContent=label+" →";
        box.replaceChildren();
        history.replaceState(null,"","#"+hash);
      }
      more.hidden=true;
      const note=node("p","Cargando historial…");
      box.append(note);
      try{
        const {entries,next}=await auth.account("myHistory",{accountId:user.id,kind,before});
        if(ticket!==version)return;
        note.remove();
        if(!entries.length&&!before)box.append(node("p",empty));
        for(const entry of entries)box.append(historyRow(kind,entry));
        more.hidden=!next;
        more.textContent="Ver más";
        more.onclick=()=>load(kind,next);
      }catch{
        if(ticket!==version)return;
        note.textContent="No se pudo cargar el historial.";
        more.hidden=false;more.textContent="Reintentar";
        more.onclick=()=>load(kind,before);
      }
    }
    for(const tab of tabs)tab.onclick=()=>load(tab.dataset.kind);
    load(Object.keys(types).find(k=>location.hash==="#"+types[k][0])||"quotes");
  }
  async function showAccount(user){
    if(teamLogin && user.staff){location.replace("gestion.html");return}
    $("staffDesk").hidden=!user.staff;
    if(teamLogin && !user.staff){
      const info=node("p","Tu cuenta ya está registrada. Para ver pedidos del equipo, solicita al administrador que autorice este correo en Gestión comercial → Equipo.");
      $("member").querySelector("header").after(info);
    }
    document.title="Mi cuenta | Eureka Clean";
    $("member").hidden=false;
    $("salute").textContent="Hola, "+user.name;
    $("email").textContent=user.email;
    $("person").value=user.profile.customerName||user.name;
    $("tel").value=user.profile.customerPhone||"";
    $("tax").value=user.profile.ruc||"";
    $("address").value=user.profile.customerAddress||"";
    $("profile").onsubmit=async e=>{
      e.preventDefault();
      $("saved").textContent="Guardando…";
      try{
        const {profile}=await auth.account("saveProfile",{name:$("person").value,phone:$("tel").value.replace(/\s/g,""),ruc:$("tax").value,address:$("address").value});
        try{
          const key="eurekaclean_proforma_meta_"+user.id;
          localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)||"{}"),...profile}));
        }catch{}
        $("saved").textContent="Datos guardados en tu cuenta.";
      }catch(error){$("saved").textContent=error.message}
    };
    $("exitAccount").onclick=async()=>{
      try{await auth.exitCustomer()}catch{$("saved").textContent="No se pudo cerrar sesión. Inténtalo otra vez."}
    };
    setupHistory(user);
  }
  await auth.ready;
  const user=auth.getSession();
  $("welcomeAccount").hidden=Boolean(user);
  document.documentElement.classList.remove("restoring-account");
  if(user)return showAccount(user);
  if(preview.getMode()!=="guest")$("accessMore").open=true;
  if(auth.unavailable){status("No se pudo recuperar tu sesión. Recarga la página.");return}
  try{await googleButton()}
  catch{status("Google no está disponible en este momento. Puedes continuar como invitado.")}
})();
