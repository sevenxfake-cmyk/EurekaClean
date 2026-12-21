(() => {
  // Solo se migra el espacio del invitado, sin importar cuentas o ediciones antiguas.
  const guest=Object.freeze({id:"invitado",name:"Invitado",role:"guest",email:"",token:""});
  try {
    for(const suffix of ["","meta_","last_","history_"]){
      const prefix="eurekaclean_proforma_"+suffix;
      const previous=prefix+"invitado@demo.eurekaclean.local";
      const value=localStorage.getItem(previous);
      if(value!==null && localStorage.getItem(prefix+guest.id)===null){
        localStorage.setItem(prefix+guest.id,value);
        localStorage.removeItem(previous);
      }
    }
  }catch{}
  const storeAccounts=true;
  const getSession=()=>customer;
  const cartSession=()=>window.EUREKA_AUTH.unavailable?null:customer||guest;
  function notify(){try{localStorage.setItem("ec.accountChange",String(Date.now()))}catch{}}
  let customer=null;
  const connected=()=>document.cookie.split(/;\s*/).includes("__Host-ec-online=1");
  async function account(action,values={}){
    const res=await fetch("/api/gestion",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({...values,action}),signal:AbortSignal.timeout(18000)});
    const data=await res.json().catch(()=>null);
    if(!res.ok||!data)throw Error(data?.error||"No se pudo conectar. Intenta nuevamente.");
    return data;
  }
  // La cookie de sesión sólo es accesible en el servidor. El marcador no da permisos.
  async function restoreCustomer(){
    if(!storeAccounts||(!connected()&&!location.pathname.endsWith("/login.html")))return;
    try{
      const {user}=await account("customerMe");
      if(user){
        customer=Object.freeze({...user,role:"customer",storeCustomer:true,token:""});
        window.dispatchEvent(new CustomEvent("auth:session-changed"));
      }else if(connected())document.cookie="__Host-ec-online=; Path=/; Secure; Max-Age=0";
    }catch{
      if(connected()){
        window.EUREKA_AUTH.unavailable=true;
      }
    }
  }
  async function exitCustomer(){
    await account("customerExit");
    customer=null;
    notify();
    location.replace("login.html");
  }
  window.addEventListener("storage",event=>{
    if(event.key==="ec.accountChange")location.reload();
  });
  window.addEventListener("pageshow",event=>{
    if(event.persisted && storeAccounts && (customer||connected()))location.reload();
  });

  window.EUREKA_AUTH={account,storeAccounts,exitCustomer,getSession,guest,cartSession};
  window.EUREKA_AUTH.ready=restoreCustomer();
})();
