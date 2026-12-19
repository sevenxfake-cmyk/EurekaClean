(async()=>{
  const auth=window.EUREKA_AUTH;
  if(!auth.storeAccounts)return;
  const $=id=>document.getElementById(id);
  document.querySelector(".auth-section").remove();
  $("account").hidden=false;
  const status=msg=>$("identityStatus").textContent=msg;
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
    status("Verificando tu cuenta…");
    try{
      const {user}=await auth.account("googleLogin",{credential});
      if(!document.cookie.split(/;\s*/).includes("__Host-ec-online=1"))throw Error("Activa las cookies de la tienda para continuar.");
      carryCart(user.id);
      preview.setMode("guest");
      try{localStorage.setItem("ec.accountChange",String(Date.now()))}catch{}
      location.replace("login.html");
    }catch(err){status(err.message)}
  }
  async function googleButton(){
    const {client,nonce}=await auth.account("googleStart");
    if(!client){status("");return}
    $("intro").textContent="Regístrate o ingresa con Google para guardar tus datos y seguir tus pedidos.";
    $("privacy").hidden=false;
    const script=document.createElement("script");
    script.src="https://accounts.google.com/gsi/client";
    script.async=true;
    await new Promise((resolve,reject)=>{
      script.onload=resolve;script.onerror=reject;document.head.append(script);
    });
    google.accounts.id.initialize({client_id:client,nonce,callback:signIn,auto_select:false,ux_mode:"popup"});
    const target=$("identityButton");
    target.hidden=false;
    google.accounts.id.renderButton(target,{theme:"outline",text:"continue_with",shape:"pill",size:"large",
      locale:"es",width:Math.min(400,target.clientWidth)});
    status("");
  }
  function renderOrders(orders){
    const box=$("orderList");
    if(!orders.length){box.textContent="Aún no tienes pedidos. Cuando envíes una proforma, podrás consultar su estado aquí.";return}
    const money=n=>"S/ "+(n/100).toFixed(2);
    for(const o of orders){
      const details=document.createElement("details"),summary=document.createElement("summary");
      const date=new Date(o.created).toLocaleDateString("es-PE",{timeZone:"America/Lima"});
      summary.textContent=`${o.id} · ${date} · ${money(o.total)}`;
      const state=document.createElement("strong");
      state.textContent=o.status;
      summary.append(state);
      details.append(summary);
      for(const i of o.items){
        const line=document.createElement("p");
        line.textContent=`${i.qty} × ${i.name} · ${money(i.cents*i.qty)}`;
        details.append(line);
      }
      box.append(details);
    }
  }
  async function showAccount(user){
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
    try{renderOrders((await auth.account("myOrders")).orders)}
    catch{$("orderList").textContent="No se pudo cargar tu historial. Vuelve a intentarlo."}
  }
  await auth.ready;
  const user=auth.getSession();
  if(user)return showAccount(user);
  $("welcomeAccount").hidden=false;
  if(preview.getMode()!=="guest")$("accessMore").open=true;
  if(auth.unavailable){status("No se pudo recuperar tu sesión. Recarga la página.");return}
  try{await googleButton()}
  catch{status("Google no está disponible en este momento. Puedes continuar como invitado.")}
})();
