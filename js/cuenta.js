(async()=>{
  const auth=window.EUREKA_AUTH;
  if(!auth.storeAccounts)return;
  const $=id=>document.getElementById(id);
  const params=new URLSearchParams(location.search);
  const mode=params.get("google");
  const returned=["listo","caducado","error"].includes(mode);
  let teamLogin=params.get("equipo")==="1";
  if(returned){
    try{
      teamLogin=sessionStorage.getItem("ec.googleTeam")==="1";
      sessionStorage.removeItem("ec.googleTeam");
    }catch{}
    history.replaceState(null,"",teamLogin?"login.html?equipo=1":"login.html");
  }
  $("emailAccess").hidden=teamLogin;
  $("accessModes").hidden=teamLogin;
  $("intro").hidden=!teamLogin;
  // El correo solo sugiere una cuenta a Google. El servidor comprueba los permisos.
  let teamHint="";
  try{
    if(teamLogin)teamHint=sessionStorage.getItem("ec.teamHint")||"";
    sessionStorage.removeItem("ec.teamHint");
  }catch{}
  $("teamForm").onsubmit=()=>{
    try{sessionStorage.setItem("ec.teamHint",$("teamEmail").value.trim())}catch{}
  };
  if(teamLogin){
    document.title="Acceso del equipo | Eureka Clean";
    $("teamEntry").hidden=true;
    $("teamAreas").hidden=$("backToCustomer").hidden=false;
    $("accessTitle").textContent="Panel de administración";
    $("intro").textContent="Ingresa con tu cuenta de Google autorizada para gestionar la tienda.";
    $("shopping").hidden=true;
    document.querySelector(".accessPicture span").textContent="Equipo Eureka Clean";
    document.querySelector(".accessPicture h2").innerHTML="Tu tienda,<br><em>al día.</em>";
    document.querySelector(".accessPicture p").textContent="Revisa los pedidos pendientes, consulta las proformas y coordina los despachos.";
  }
  const status=msg=>{
    $("identityStatus").textContent=msg;
    $("identityStatus").classList.toggle("isLoading",msg==="Verificando tu cuenta…");
    $("identityButton").setAttribute("aria-busy",String(Boolean(msg)));
  };
  function carryCart(id){
    const prefix="eurekaclean_proforma_";
    const from=prefix+auth.guest.id;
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
  const alternate=$("identityAlternate"),retry=$("identityRetry");
  const canChoose="IdentityCredential" in window;
  // Solo el dominio registrado en Google puede recibir el POST de regreso.
  const directAvailable=location.origin==="https://eurekaclean.vercel.app";
  const redirect=directAvailable && (mode==="directo" || !mode);
  const integrated=canChoose && !redirect && mode!=="ventana";
  const otherMode=new URL(location.href);
  const fallback=!redirect && directAvailable && (integrated || !canChoose)
    ?"directo":canChoose && !integrated?"integrado":"ventana";
  otherMode.searchParams.set("google",fallback);
  alternate.href=otherMode.href;
  alternate.textContent={
    integrado:"Usar el selector del navegador",
    ventana:"Usar ventana de Google",
    directo:"Continuar en esta pestaña"
  }[fallback];
  $("helpAlternate").href=otherMode.href;
  $("helpAlternate").textContent=alternate.textContent;
  $("helpAlternate").hidden=!canChoose && !directAvailable;
  retry.onclick=()=>location.reload();
  let hintTimer,checking=false;
  function showHelp(){
    if(checking)return;
    $("identityError").textContent=redirect||integrated
      ?"Si Google no se abre, elige «"+alternate.textContent+"» y vuelve a pulsar «Continuar con Google»."
      :"Si Google no se abre, permite las ventanas emergentes para esta tienda y vuelve a intentarlo.";
    $("identityRecovery").hidden=false;
    retry.hidden=false;
  }
  function onGoogleClick(){
    clearTimeout(hintTimer);
    $("identityError").textContent="";
    $("identityRecovery").hidden=true;
    retry.hidden=true;
    if(redirect){
      try{sessionStorage.setItem("ec.googleTeam",teamLogin?"1":"0")}catch{}
    }
    hintTimer=setTimeout(()=>{if(document.hasFocus())showHelp()},6000);
  }
  function loadFailed(){
    status("Google no está disponible en este momento. Comprueba tu conexión y vuelve a intentarlo.");
    $("identityRecovery").hidden=false;
    retry.hidden=false;
  }
  function finishLogin(user,fromGoogle=false){
    if(!fromGoogle && !document.cookie.split(/;\s*/).includes("__Host-ec-online=1"))throw Error("Activa las cookies de la tienda para continuar.");
    if(!user.admin)carryCart(user.id);
    try{localStorage.setItem("ec.accountChange",String(Date.now()))}catch{}
    if(user.admin || (teamLogin && user.staff))location.replace("gestion.html");
    else if(!fromGoogle){history.scrollRestoration="manual";location.reload()}
  }
  let registering=true;
  const password=$("accountPassword");
  function showPassword(visible){
    password.type=visible?"text":"password";
    $("passwordToggle").setAttribute("aria-label",visible?"Ocultar contraseña":"Mostrar contraseña");
  }
  $("passwordToggle").onclick=()=>showPassword(password.type==="password");
  function switchMode(create){
    if(checking || registering===create)return;
    registering=create;
    $("accessTitle").textContent=create?"Crea tu cuenta":"Inicia sesión";
    $("loginPrompt").hidden=!create;
    $("registerPrompt").hidden=create;
    $(create?"existingAccount":"newAccount").focus({preventScroll:true});
    $("signupFields").hidden=!create;
    $("formError").textContent="";
    $("accessSubmit").textContent=create?"Crear cuenta":"Iniciar sesión";
    password.value="";
    showPassword(false);
    password.autocomplete=create?"new-password":"current-password";
    password.minLength=create?15:1;
    password.placeholder=create?"Mínimo 15 caracteres":"Tu contraseña";
  }
  $("newAccount").onclick=()=>switchMode(true);
  $("existingAccount").onclick=()=>switchMode(false);
  $("accessForm").onsubmit=async e=>{
    e.preventDefault();
    if(checking||teamLogin||auth.unavailable)return;
    checking=true;
    clearTimeout(hintTimer);
    $("formError").textContent="";
    $("identityError").textContent="";
    const button=$("accessSubmit");
    button.disabled=true;
    button.textContent=registering?"Creando cuenta…":"Ingresando…";
    try{
      const values={email:$("accountEmail").value.trim(),password:password.value};
      if(registering && $("signupFields").open)Object.assign(values,{name:$("signupName").value,phone:$("signupPhone").value,ruc:$("signupRuc").value});
      const {user}=await auth.account(registering?"emailRegister":"emailLogin",values);
      password.value="";
      finishLogin(user);
    }catch(err){
      checking=false;
      button.disabled=false;
      button.textContent=registering?"Crear cuenta":"Iniciar sesión";
      $("formError").textContent=err instanceof TypeError || err.name==="TimeoutError"
        ?"No se pudo conectar. Comprueba tu conexión y vuelve a intentarlo.":err.message;
    }
  };
  async function signIn({credential}={}){
    if(checking)return;
    clearTimeout(hintTimer);
    if(!credential){showHelp();return}
    checking=true;
    retry.hidden=alternate.hidden=true;
    $("identityError").textContent="";
    status("Verificando tu cuenta…");
    try{
      const {user}=await auth.account("googleLogin",{credential});
      finishLogin(user);
    }catch(err){
      checking=false;
      status("");
      $("identityRecovery").hidden=false;
      retry.hidden=false;
      alternate.hidden=!canChoose && !directAvailable;
      $("identityError").textContent=err.name==="TimeoutError"
        ?"La verificación tardó demasiado. Vuelve a intentarlo.":err.message;
    }
  }
  async function googleButton(){
    const {client,nonce}=await auth.account("googleStart",{redirect});
    if(!client){
      status("El acceso con Google aún no está disponible.");
      return;
    }
    const script=document.createElement("script");
    script.src="https://accounts.google.com/gsi/client";
    script.async=true;
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error("Google no respondió.")),15000);
      script.onload=()=>{clearTimeout(timer);resolve()};
      script.onerror=()=>{clearTimeout(timer);reject(Error("Google no cargó."))};
      document.head.append(script);
    });
    // Un solo inicio del SDK por página. Al cambiar de método se solicita un nuevo nonce.
    const options=redirect
      ?{ux_mode:"redirect",login_uri:location.origin+"/api/gestion"}
      :{ux_mode:"popup",callback:signIn,use_fedcm_for_button:integrated};
    if(teamLogin && teamHint)options.login_hint=teamHint;
    google.accounts.id.initialize({client_id:client,nonce,auto_select:false,button_auto_select:false,...options});
    const target=$("identityButton");
    target.setAttribute("aria-busy","true");
    target.hidden=false;
    let drawnWidth=0;
    function draw(){
      const width=Math.min(400,target.clientWidth);
      if(!width || width===drawnWidth || checking)return;
      drawnWidth=width;
      target.replaceChildren();
      google.accounts.id.renderButton(target,{theme:"outline",text:"continue_with",shape:"rectangular",
        size:"large",logo_alignment:"center",locale:"es",width,click_listener:onGoogleClick});
    }
    draw();
    if("ResizeObserver" in window){
      let resizeTimer;
      new ResizeObserver(()=>{
        clearTimeout(resizeTimer);
        resizeTimer=setTimeout(draw,180);
      }).observe(target);
    }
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
    if(!target.querySelector("iframe,button,[role=button]"))return loadFailed();
    status("");
    alternate.hidden=!canChoose && !directAvailable;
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
    if(user.admin || (teamLogin && user.staff)){location.replace("gestion.html");return}
    if(user.staff){
      $("staffDesk").href="gestion.html";
      $("staffDesk").textContent="Abrir panel de administración →";
    }
    document.title="Mi cuenta | Eureka Clean";
    $("member").hidden=false;
    $("memberType").textContent=user.provider==="email"?"MI CUENTA · CORREO":"MI CUENTA · GOOGLE";
    function greet(name){$("salute").textContent=name?"Hola, "+name:"Mi perfil"}
    greet(user.profile.customerName??user.name);
    $("email").textContent=user.email;
    $("person").value=user.profile.customerName??user.name;
    $("tel").value=user.profile.customerPhone||"";
    $("tax").value=user.profile.ruc||"";
    $("address").value=user.profile.customerAddress||"";
    $("profile").onsubmit=async e=>{
      e.preventDefault();
      const button=$("profile").querySelector("button");
      if(button.disabled)return;
      button.disabled=true;
      $("saved").textContent="Guardando…";
      try{
        const {profile}=await auth.account("saveProfile",{accountId:user.id,name:$("person").value,phone:$("tel").value.replace(/\s/g,""),ruc:$("tax").value,address:$("address").value});
        try{
          const key="eurekaclean_proforma_meta_"+user.id;
          localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)||"{}"),...profile}));
        }catch{}
        Object.assign(user.profile,profile);
        window.dispatchEvent(new CustomEvent("auth:session-changed"));
        greet(profile.customerName);
        $("saved").textContent="Datos guardados en tu cuenta.";
      }catch(error){$("saved").textContent=error.message}finally{button.disabled=false}
    };
    $("exitAccount").onclick=async()=>{
      const exit=$("exitAccount");
      exit.disabled=true;
      exit.textContent="Cerrando sesión…";
      try{await auth.exitCustomer()}catch{
        exit.disabled=false;
        exit.textContent="Reintentar cierre de sesión";
        $("saved").textContent="No se pudo cerrar sesión. Inténtalo otra vez.";
      }
    };
    setupHistory(user);
  }
  await auth.ready;
  const user=auth.getSession();
  $("checkingAccount").hidden=true;
  const switchAccount=teamLogin && user && !user.staff;
  $("welcomeAccount").hidden=Boolean(user) && !switchAccount;
  if(switchAccount){
    $("intro").textContent="Esta sesión es de cliente. Elige la cuenta de Google de administración para ver los pedidos.";
    $("backToCustomer").lastChild.textContent="Volver a mi cuenta";
  }
  if(auth.unavailable)$("emailAccess").hidden=true;
  document.documentElement.classList.remove("restoring-account");
  if(user && !switchAccount){
    if(mode==="listo" && user.provider==="google"){
      finishLogin(user,true);
      if(user.admin || (teamLogin && user.staff))return;
    }
    return showAccount(user);
  }
  if(returned && !switchAccount){
    $("identityRecovery").hidden=false;
    $("identityError").textContent=mode==="caducado"
      ?"Google no pudo validar el regreso a la tienda. Vuelve a elegir tu cuenta."
      :"No se pudo recuperar la sesión de Google. Comprueba las cookies de la tienda y vuelve a intentarlo.";
  }
  if(auth.unavailable){$("identityRecovery").hidden=false;status("No se pudo recuperar tu sesión.");retry.hidden=false;return}
  try{await googleButton()}
  catch{loadFailed()}
})();
